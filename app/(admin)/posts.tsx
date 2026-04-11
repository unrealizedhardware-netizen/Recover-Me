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
import { collection, query, getDocs, deleteDoc, doc, orderBy } from 'firebase/firestore';
import { db } from '../../constants/firebase';
import { deleteFromCloudflare } from '../../constants/cloudflare';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

interface Post {
  id: string;
  type: 'lost' | 'found';
  title: string;
  userEmail: string;
  imageUrls: string[];
  createdAt: any;
}

export default function AdminPostsScreen() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [filteredPosts, setFilteredPosts] = useState<Post[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [totalPosts, setTotalPosts] = useState(0);
  const router = useRouter();

  useEffect(() => {
    loadPosts();
  }, []);

  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredPosts(posts);
    } else {
      const filtered = posts.filter(post =>
        post.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.userEmail.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredPosts(filtered);
    }
  }, [searchQuery, posts]);

  const loadPosts = async () => {
    setLoading(true);
    try {
      const lostQuery = query(collection(db, 'lostItems'), orderBy('createdAt', 'desc'));
      const foundQuery = query(collection(db, 'foundItems'), orderBy('createdAt', 'desc'));

      const [lostSnapshot, foundSnapshot] = await Promise.all([
        getDocs(lostQuery),
        getDocs(foundQuery)
      ]);

      const lostPosts: Post[] = lostSnapshot.docs.map(doc => ({
        id: doc.id,
        type: 'lost',
        title: doc.data().itemName || 'Untitled',
        userEmail: doc.data().userEmail || 'Unknown',
        imageUrls: doc.data().imageUrls || [],
        createdAt: doc.data().createdAt,
      }));

      const foundPosts: Post[] = foundSnapshot.docs.map(doc => ({
        id: doc.id,
        type: 'found',
        title: doc.data().itemDescription || 'Untitled',
        userEmail: doc.data().userEmail || 'Unknown',
        imageUrls: doc.data().imageUrls || [],
        createdAt: doc.data().createdAt,
      }));

      const allPosts = [...lostPosts, ...foundPosts].sort((a, b) =>
        b.createdAt?.toMillis() - a.createdAt?.toMillis()
      );

      setPosts(allPosts);
      setFilteredPosts(allPosts);
      setTotalPosts(allPosts.length);
    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  const deletePost = async (postId: string, type: 'lost' | 'found', title: string, imageUrls: string[]) => {
    Alert.alert(
      'Delete Post',
      `Are you sure you want to delete "${title}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const collectionName = type === 'lost' ? 'lostItems' : 'foundItems';
              await deleteDoc(doc(db, collectionName, postId));

              for (const url of imageUrls) {
                await deleteFromCloudflare(url);
              }

              Alert.alert('Success', 'Post deleted successfully');
              loadPosts();
            } catch (error: any) {
              Alert.alert('Error', error.message);
            }
          }
        }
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
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Posts Management</Text>
        <Text style={styles.headerSubtitle}>Total Posts: {totalPosts}</Text>
      </View>

      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#7E8A99" style={styles.searchIcon} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search posts..."
          placeholderTextColor="#7E8A99"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <FlatList
        data={filteredPosts}
        keyExtractor={item => `${item.type}-${item.id}`}
        renderItem={({ item }) => (
          <View style={styles.postCard}>
            {item.imageUrls[0] && (
              <Image source={{ uri: item.imageUrls[0] }} style={styles.postImage} />
            )}
            <View style={styles.postInfo}>
              <View style={styles.postBadge}>
                <Text style={styles.postBadgeText}>{item.type.toUpperCase()}</Text>
              </View>
              <Text style={styles.postTitle} numberOfLines={2}>{item.title}</Text>
              <Text style={styles.postUser}>Posted by: {item.userEmail}</Text>
            </View>
            <View style={styles.postActions}>
              <TouchableOpacity
                style={styles.viewButton}
                onPress={() => router.push({
                  pathname: '/item-details',
                  params: { itemId: item.id, type: item.type }
                })}>
                <Ionicons name="eye-outline" size={20} color="#1E90FF" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={() => deletePost(item.id, item.type, item.title, item.imageUrls)}>
                <Ionicons name="trash-outline" size={20} color="#FF4444" />
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={
          <Text style={styles.emptyText}>No posts found</Text>
        }
        contentContainerStyle={styles.listContent}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1A1D26',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#1A1D26',
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#7E8A99',
    marginTop: 4,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2D3340',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    padding: 14,
    color: '#FFFFFF',
    fontSize: 16,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  postCard: {
    backgroundColor: '#2D3340',
    borderRadius: 12,
    marginBottom: 12,
    overflow: 'hidden',
  },
  postImage: {
    width: '100%',
    height: 150,
    backgroundColor: '#1A1D26',
  },
  postInfo: {
    padding: 16,
  },
  postBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#1E90FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginBottom: 8,
  },
  postBadgeText: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  postTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  postUser: {
    fontSize: 12,
    color: '#7E8A99',
  },
  postActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    padding: 16,
    paddingTop: 0,
  },
  viewButton: {
    padding: 8,
    marginRight: 8,
  },
  deleteButton: {
    padding: 8,
  },
  emptyText: {
    textAlign: 'center',
    color: '#7E8A99',
    fontSize: 16,
    marginTop: 40,
  },
});