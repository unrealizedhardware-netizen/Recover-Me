// app/(admin)/users.tsx
// ✅ FIX #1: Added safe area top padding
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  TextInput,
  ActivityIndicator,
  Image,
} from 'react-native';
import { collection, query, getDocs, deleteDoc, doc, where } from 'firebase/firestore';
import { db } from '../../constants/firebase';
import { deleteUserPhotos } from '../../constants/cloudflare';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface UserData {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  photoURL: string | null;
  totalPosts: number;
}

export default function AdminUsersScreen() {
  const [users, setUsers] = useState<UserData[]>([]);
  const [filteredUsers, setFilteredUsers] = useState<UserData[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [totalUsers, setTotalUsers] = useState(0);
  // ✅ FIX #1
  const insets = useSafeAreaInsets();

  useEffect(() => {
    loadUsers();
  }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredUsers(users);
    } else {
      const filtered = users.filter(user =>
        user.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        `${user.firstName} ${user.lastName}`.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredUsers(filtered);
    }
  }, [searchQuery, users]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const usersSnapshot = await getDocs(collection(db, 'users'));
      const usersData: UserData[] = [];

      for (const userDoc of usersSnapshot.docs) {
        const userData = userDoc.data();
        
        const lostQuery = query(collection(db, 'lostItems'), where('userId', '==', userDoc.id));
        const foundQuery = query(collection(db, 'foundItems'), where('userId', '==', userDoc.id));
        
        const [lostSnapshot, foundSnapshot] = await Promise.all([
          getDocs(lostQuery),
          getDocs(foundQuery)
        ]);

        const totalPosts = lostSnapshot.size + foundSnapshot.size;

        usersData.push({
          id: userDoc.id,
          email: userData.email || 'No email',
          firstName: userData.firstName || 'No',
          lastName: userData.lastName || 'Name',
          photoURL: userData.photoURL || null,
          totalPosts,
        });
      }

      setUsers(usersData);
      setFilteredUsers(usersData);
      setTotalUsers(usersData.length);
    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  const deleteUser = async (userId: string, userName: string) => {
    Alert.alert(
      'Delete User',
      `Are you sure you want to permanently delete ${userName} and all their data?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const lostQuery = query(collection(db, 'lostItems'), where('userId', '==', userId));
              const foundQuery = query(collection(db, 'foundItems'), where('userId', '==', userId));
              
              const [lostSnapshot, foundSnapshot] = await Promise.all([
                getDocs(lostQuery),
                getDocs(foundQuery)
              ]);

              for (const item of lostSnapshot.docs) {
                await deleteDoc(doc(db, 'lostItems', item.id));
              }
              for (const item of foundSnapshot.docs) {
                await deleteDoc(doc(db, 'foundItems', item.id));
              }

              await deleteUserPhotos(userId);
              await deleteDoc(doc(db, 'users', userId));

              setUsers(prev => prev.filter(u => u.id !== userId));
              Alert.alert('Success', `${userName} has been deleted.`);
            } catch (error: any) {
              Alert.alert('Error', error.message);
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1E90FF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* ✅ FIX #1: paddingTop uses safe area inset */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.title}>Users ({totalUsers})</Text>
        <TouchableOpacity onPress={loadUsers}>
          <Ionicons name="refresh-outline" size={24} color="#1E90FF" />
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#7E8A99" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search users..."
          placeholderTextColor="#7E8A99"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <FlatList
        data={filteredUsers}
        renderItem={({ item }) => (
          <View style={styles.userCard}>
            {item.photoURL ? (
              <Image source={{ uri: item.photoURL }} style={styles.avatar} />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitial}>
                  {item.firstName.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{item.firstName} {item.lastName}</Text>
              <Text style={styles.userEmail}>{item.email}</Text>
              <Text style={styles.userPosts}>{item.totalPosts} posts</Text>
            </View>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={() => deleteUser(item.id, `${item.firstName} ${item.lastName}`)}
            >
              <Ionicons name="trash-outline" size={20} color="#FF4444" />
            </TouchableOpacity>
          </View>
        )}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {searchQuery ? 'No matching users' : 'No users found'}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#1A1D26' },
  loadingContainer: { flex: 1, backgroundColor: '#1A1D26', justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  title: { fontSize: 24, fontWeight: 'bold', color: '#FFFFFF' },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2D3340',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, padding: 14, color: '#FFFFFF', fontSize: 16 },
  listContent: { paddingHorizontal: 20, paddingBottom: 100 },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2D3340',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  avatar: { width: 50, height: 50, borderRadius: 25 },
  avatarPlaceholder: {
    width: 50, height: 50, borderRadius: 25,
    backgroundColor: '#1E90FF', justifyContent: 'center', alignItems: 'center',
  },
  avatarInitial: { fontSize: 22, fontWeight: 'bold', color: '#FFFFFF' },
  userInfo: { flex: 1, marginLeft: 12 },
  userName: { fontSize: 16, fontWeight: 'bold', color: '#FFFFFF', marginBottom: 2 },
  userEmail: { fontSize: 12, color: '#7E8A99', marginBottom: 2 },
  userPosts: { fontSize: 12, color: '#1E90FF' },
  deleteButton: { padding: 8 },
  emptyText: { textAlign: 'center', color: '#7E8A99', fontSize: 16, marginTop: 40 },
});
