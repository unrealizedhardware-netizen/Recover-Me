import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  TextInput,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { collection, query, where, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { db } from '../../constants/firebase';
import { useRouter } from 'expo-router';
import { useAuth } from '../../contexts/AuthContext';
import { ADMIN_EMAIL } from '../../constants/firebase';

interface Item {
  id: string;
  itemName?: string;
  itemDescription?: string;
  location?: string;
  locationFound?: string;
  imageUrl?: string;
  createdAt: any;
}

export default function HomeScreen() {
  const [recentLost, setRecentLost] = useState<Item[]>([]);
  const [popularItems, setPopularItems] = useState<Item[]>([]);
  const [filteredItems, setFilteredItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const router = useRouter();
  const { user } = useAuth();

  useEffect(() => {
    const lostQuery = query(
      collection(db, 'lostItems'),
      where('status', '==', 'active'),
      orderBy('createdAt', 'desc'),
      limit(3)
    );

    const unsubscribeLost = onSnapshot(lostQuery, (snapshot) => {
      const items = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      })) as Item[];
      setRecentLost(items);
      setLoading(false);
    });

    const foundQuery = query(
      collection(db, 'foundItems'),
      where('status', '==', 'active'),
      orderBy('createdAt', 'desc'),
      limit(6)
    );

    const unsubscribeFound = onSnapshot(foundQuery, (snapshot) => {
      const items = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data(),
      })) as Item[];
      const combined = [...recentLost.slice(0, 3), ...items.slice(0, 3)];
      setPopularItems(combined);
      setFilteredItems(combined);
    });

    return () => {
      unsubscribeLost();
      unsubscribeFound();
    };
  }, []);

  // Search functionality
  useEffect(() => {
    if (searchQuery.trim() === '') {
      setFilteredItems(popularItems);
    } else {
      const filtered = popularItems.filter(item => {
        const title = 'itemName' in item ? item.itemName : item.itemDescription;
        const location = 'location' in item ? item.location : item.locationFound;
        return (
          title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          location?.toLowerCase().includes(searchQuery.toLowerCase())
        );
      });
      setFilteredItems(filtered);
    }
  }, [searchQuery, popularItems]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1E90FF" />
      </View>
    );
  }

  const isAdmin = user?.email === ADMIN_EMAIL;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>
          Recover Me {isAdmin && <Text style={styles.adminBadge}>(Admin)</Text>}
        </Text>
      </View>

      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search for items"
          placeholderTextColor="#7E8A99"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        <Text style={styles.sectionTitle}>Recent Listings</Text>
        <FlatList
          horizontal
          data={recentLost}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.recentCard}
              onPress={() => router.push({
                pathname: '/item-details',
                params: { itemId: item.id, type: 'lost' }
              })}>
              {item.imageUrl ? (
                <Image source={{ uri: item.imageUrl }} style={styles.recentImage} />
              ) : (
                <View style={[styles.recentImage, styles.placeholderImage]}>
                  <Text style={styles.placeholderText}>📦</Text>
                </View>
              )}
              <Text style={styles.recentTitle} numberOfLines={1}>{item.itemName}</Text>
              <Text style={styles.recentLocation} numberOfLines={1}>
                Lost near {item.location}
              </Text>
            </TouchableOpacity>
          )}
          keyExtractor={item => item.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.horizontalList}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No recent listings</Text>
          }
        />

        <Text style={styles.sectionTitle}>
          {searchQuery ? 'Search Results' : 'Popular Items'}
        </Text>
        <View style={styles.popularGrid}>
          {filteredItems.map((item) => {
            const isLost = 'itemName' in item;
            const title = isLost ? item.itemName : item.itemDescription;
            const location = isLost ? item.location : item.locationFound;
            
            return (
              <TouchableOpacity
                key={item.id}
                style={styles.popularCard}
                onPress={() => router.push({
                  pathname: '/item-details',
                  params: { itemId: item.id, type: isLost ? 'lost' : 'found' }
                })}>
                {item.imageUrl ? (
                  <Image source={{ uri: item.imageUrl }} style={styles.popularImage} />
                ) : (
                  <View style={[styles.popularImage, styles.placeholderImage]}>
                    <Text style={styles.placeholderText}>📦</Text>
                  </View>
                )}
                <Text style={styles.popularTitle} numberOfLines={1}>
                  {isLost ? 'Lost' : 'Found'}: {title}
                </Text>
                <Text style={styles.popularLocation} numberOfLines={1}>
                  Near {location}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {filteredItems.length === 0 && (
          <Text style={styles.emptyText}>
            {searchQuery ? 'No items found' : 'No popular items'}
          </Text>
        )}
        <View style={{ height: 100 }} />
      </ScrollView>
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
  adminBadge: {
    fontSize: 16,
    color: '#1E90FF',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2D3340',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 24,
    paddingHorizontal: 16,
  },
  searchIcon: {
    fontSize: 20,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    padding: 14,
    color: '#FFFFFF',
    fontSize: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginLeft: 20,
    marginBottom: 16,
    marginTop: 8,
  },
  horizontalList: {
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  recentCard: {
    marginRight: 16,
    width: 200,
  },
  recentImage: {
    width: 200,
    height: 200,
    borderRadius: 16,
    backgroundColor: '#2D3340',
  },
  recentTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 12,
  },
  recentLocation: {
    fontSize: 14,
    color: '#7E8A99',
    marginTop: 4,
  },
  popularGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 12,
  },
  popularCard: {
    width: '50%',
    padding: 8,
  },
  popularImage: {
    width: '100%',
    height: 150,
    borderRadius: 16,
    backgroundColor: '#2D3340',
  },
  popularTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginTop: 12,
  },
  popularLocation: {
    fontSize: 12,
    color: '#7E8A99',
    marginTop: 4,
  },
  placeholderImage: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 48,
  },
  emptyText: {
    textAlign: 'center',
    color: '#7E8A99',
    fontSize: 16,
    marginTop: 20,
    marginHorizontal: 20,
  },
});