import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  TextInput,
} from 'react-native';
import { collection, query, orderBy, onSnapshot, doc, deleteDoc } from 'firebase/firestore';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { db } from '../../constants/firebase';
import { showAlert, showConfirm } from '../../utils/dialog';
import { colors, fonts, radii } from "../../constants/theme";

interface Item {
  id: string;
  itemName?: string;
  itemDescription?: string;
  userEmail: string;
  imageUrls?: string[];
  createdAt: any;
}

export default function AdminReportsScreen() {
  const [activeTab, setActiveTab] = useState<'lost' | 'found'>('lost');
  const [lostItems, setLostItems] = useState<Item[]>([]);
  const [foundItems, setFoundItems] = useState<Item[]>([]);
  const [filteredItems, setFilteredItems] = useState<Item[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    const lostQuery = query(
      collection(db, 'lostItems'),
      orderBy('createdAt', 'desc')
    );

    const foundQuery = query(
      collection(db, 'foundItems'),
      orderBy('createdAt', 'desc')
    );

    const unsubscribeLost = onSnapshot(
      lostQuery,
      (snapshot) => {
        const items = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
        })) as Item[];
        setLostItems(items);
        setLoading(false);
      },
      (error) => {
        console.error('Admin lostItems snapshot error:', error);
        setLoading(false);
      }
    );

    const unsubscribeFound = onSnapshot(
      foundQuery,
      (snapshot) => {
        const items = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data(),
        })) as Item[];
        setFoundItems(items);
        setLoading(false);
      },
      (error) => {
        console.error('Admin foundItems snapshot error:', error);
        setLoading(false);
      }
    );

    return () => {
      unsubscribeLost();
      unsubscribeFound();
    };
  }, []);

  useEffect(() => {
    const currentItems = activeTab === 'lost' ? lostItems : foundItems;
    
    if (searchQuery.trim() === '') {
      setFilteredItems(currentItems);
    } else {
      const filtered = currentItems.filter(item => {
        const title = item.itemName || item.itemDescription || '';
        return (
          title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          item.userEmail.toLowerCase().includes(searchQuery.toLowerCase())
        );
      });
      setFilteredItems(filtered);
    }
  }, [searchQuery, lostItems, foundItems, activeTab]);

  const handleDelete = (itemId: string, type: 'lost' | 'found') => {
    showConfirm(
      'Delete Report',
      'Are you sure you want to delete this report?',
      async () => {
        try {
          const collectionName = type === 'lost' ? 'lostItems' : 'foundItems';
          await deleteDoc(doc(db, collectionName, itemId));
          showAlert('Success', 'Report deleted successfully');
        } catch (error: any) {
          showAlert('Error', error?.message || 'Failed to delete report.');
        }
      },
      'Delete'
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
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.title}>Admin Panel</Text>
      </View>

      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search reports..."
          accessibilityLabel="Search reports..."
          placeholderTextColor={colors.outline}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <View style={styles.stats}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{lostItems.length}</Text>
          <Text style={styles.statLabel}>Lost Items</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{foundItems.length}</Text>
          <Text style={styles.statLabel}>Found Items</Text>
        </View>
      </View>

      <View style={styles.tabs}>
        <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={[styles.tab, activeTab === 'lost' && styles.activeTab]}
          onPress={() => setActiveTab('lost')}>
          <Text style={[styles.tabText, activeTab === 'lost' && styles.activeTabText]}>
            Lost Reports
          </Text>
        </TouchableOpacity>
        <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={[styles.tab, activeTab === 'found' && styles.activeTab]}
          onPress={() => setActiveTab('found')}>
          <Text style={[styles.tabText, activeTab === 'found' && styles.activeTabText]}>
            Found Reports
          </Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={filteredItems}
        renderItem={({ item }) => (
          <View style={styles.listItem}>
            {item.imageUrls && item.imageUrls[0] ? (
              <Image source={{ uri: item.imageUrls[0] }} style={styles.itemImage} />
            ) : (
              <View style={[styles.itemImage, styles.placeholderImage]}>
                <Text style={styles.placeholderText}>📦</Text>
              </View>
            )}
            <View style={styles.itemInfo}>
              <Text style={styles.itemTitle}>
                {item.itemName || item.itemDescription}
              </Text>
              <Text style={styles.itemSubtitle}>By: {item.userEmail}</Text>
              <Text style={styles.itemSubtitle}>
                {item.createdAt?.toDate?.()?.toLocaleDateString?.() || 'Recently'}
              </Text>
            </View>
            <TouchableOpacity accessibilityRole="button" hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={styles.deleteButton}
              onPress={() => handleDelete(item.id, activeTab)}>
              <Text style={styles.deleteButtonText}>Delete</Text>
            </TouchableOpacity>
          </View>
        )}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            {searchQuery ? 'No matching reports' : 'No reports'}
          </Text>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    paddingTop: 60,
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  title: {
    fontSize: 24,
    fontFamily: fonts.bold,
    color: colors.onSurface,
  },
  searchContainer: {
    borderColor: colors.outlineVariant,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.inputFill,
    borderRadius: radii.md,
    marginHorizontal: 20,
    marginBottom: 20,
    paddingHorizontal: 16,
  },
  searchIcon: {
    fontSize: 20,
    fontFamily: fonts.regular,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    padding: 14,
    color: colors.onSurface,
    fontSize: 16,
    fontFamily: fonts.regular,
  },
  stats: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  statCard: {
    borderColor: colors.border,
    borderWidth: 1,
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 20,
    marginHorizontal: 8,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 32,
    fontFamily: fonts.bold,
    color: colors.secondary,
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    fontFamily: fonts.regular,
    color: colors.neutral,
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 24,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTab: {
    borderBottomColor: colors.secondary,
  },
  tabText: {
    fontSize: 16,
    fontFamily: fonts.semibold,
    color: colors.neutral,
  },
  activeTabText: {
    color: colors.secondary,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  listItem: {
    borderColor: colors.border,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 12,
    marginBottom: 12,
  },
  itemImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: colors.surfaceLow,
  },
  placeholderImage: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 24,
    fontFamily: fonts.regular,
  },
  itemInfo: {
    flex: 1,
    marginLeft: 12,
  },
  itemTitle: {
    fontSize: 16,
    fontFamily: fonts.bold,
    color: colors.onSurface,
    marginBottom: 4,
  },
  itemSubtitle: {
    fontSize: 12,
    fontFamily: fonts.regular,
    color: colors.neutral,
  },
  deleteButton: {
    minHeight: 48,
    backgroundColor: colors.error,
    borderRadius: radii.md,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  deleteButtonText: {
    color: colors.onPrimary,
    fontSize: 14,
    fontFamily: fonts.semibold,
  },
  emptyText: {
    textAlign: 'center',
    color: colors.neutral,
    fontSize: 16,
    fontFamily: fonts.regular,
    marginTop: 40,
  },
});
