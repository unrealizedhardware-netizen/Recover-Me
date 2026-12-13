// app/(admin)/users.tsx
// ✅ FIX #1: Added safe area top padding
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Image,
} from 'react-native';
import { collection, query, getDocs, deleteDoc, doc, where } from 'firebase/firestore';
import { db } from '../../constants/firebase';
import { adminDeleteUser } from '../../constants/cloudflare';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { showAlert, showConfirm } from '../../utils/dialog';
import { colors, fonts, radii } from "../../constants/theme";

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
        (user.email || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        `${user.firstName || ''} ${user.lastName || ''}`.toLowerCase().includes(searchQuery.toLowerCase())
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
          email: userData?.email || 'No email',
          firstName: userData?.firstName || 'No',
          lastName: userData?.lastName || 'Name',
          photoURL: userData?.photoURL || null,
          totalPosts,
        });
      }

      setUsers(usersData);
      setFilteredUsers(usersData);
      setTotalUsers(usersData.length);
    } catch (error: any) {
      showAlert('Error', error?.message || 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  };

  const deleteUser = (userId: string, userName: string) => {
    showConfirm(
      'Delete User',
      `Are you sure you want to permanently delete ${userName} and all their data?`,
      async () => {
        try {
          const lostQuery = query(collection(db, 'lostItems'), where('userId', '==', userId));
          const foundQuery = query(collection(db, 'foundItems'), where('userId', '==', userId));

          const [lostSnapshot, foundSnapshot] = await Promise.all([
            getDocs(lostQuery),
            getDocs(foundQuery),
          ]);

          for (const item of lostSnapshot.docs) {
            await deleteDoc(doc(db, 'lostItems', item.id));
          }
          for (const item of foundSnapshot.docs) {
            await deleteDoc(doc(db, 'foundItems', item.id));
          }

          await adminDeleteUser(userId);
          await deleteDoc(doc(db, 'users', userId));

          setUsers(prev => prev.filter(u => u.id !== userId));
          setTotalUsers(prev => Math.max(0, prev - 1));
          showAlert('Success', `${userName} has been deleted.`);
        } catch (error: any) {
          showAlert('Error', error?.message || 'Failed to delete user.');
        }
      },
      'Delete',
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.secondary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* ✅ FIX #1: paddingTop uses safe area inset */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.title}>Users ({totalUsers})</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Refresh users" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} onPress={loadUsers}>
          <Ionicons name="refresh-outline" size={24} color={colors.secondary} />
        </TouchableOpacity>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color={colors.neutral} style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search users..."
          accessibilityLabel="Search users..."
          placeholderTextColor={colors.outline}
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
                  {item.firstName?.charAt(0)?.toUpperCase() ?? '?'}
                </Text>
              </View>
            )}
            <View style={styles.userInfo}>
              <Text style={styles.userName}>{item.firstName || 'No'} {item.lastName || 'Name'}</Text>
              <Text style={styles.userEmail}>{item.email || 'No email'}</Text>
              <Text style={styles.userPosts}>{item.totalPosts} posts</Text>
            </View>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Delete user" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.deleteButton}
              onPress={() => deleteUser(item.id, `${item.firstName} ${item.lastName}`)}
            >
              <Ionicons name="trash-outline" size={20} color={colors.error} />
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
  container: { flex: 1, backgroundColor: colors.background },
  loadingContainer: { flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  title: { fontFamily: fonts.bold, fontSize: 24, color: colors.onSurface },
  searchContainer: {
    borderColor: colors.outlineVariant,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inputFill,
    borderRadius: radii.md,
    marginHorizontal: 20,
    marginBottom: 16,
    paddingHorizontal: 16,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, padding: 14, color: colors.onSurface, fontFamily: fonts.regular, fontSize: 16 },
  listContent: { paddingHorizontal: 20, paddingBottom: 100 },
  userCard: {
    borderColor: colors.border,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 16,
    marginBottom: 12,
  },
  avatar: { width: 50, height: 50, borderRadius: 25 },
  avatarPlaceholder: {
    width: 50, height: 50, borderRadius: 25,
    backgroundColor: colors.primaryContainer, justifyContent: 'center', alignItems: 'center',
  },
  avatarInitial: { fontFamily: fonts.bold, fontSize: 22, color: colors.onPrimary },
  userInfo: { flex: 1, marginLeft: 12 },
  userName: { fontFamily: fonts.bold, fontSize: 16, color: colors.onSurface, marginBottom: 2 },
  userEmail: { fontFamily: fonts.regular, fontSize: 12, color: colors.neutral, marginBottom: 2 },
  userPosts: { fontFamily: fonts.regular, fontSize: 12, color: colors.secondary },
  deleteButton: { padding: 8 },
  emptyText: { textAlign: 'center', color: colors.neutral, fontFamily: fonts.regular, fontSize: 16, marginTop: 40 },
});
