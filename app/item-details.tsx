import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  Alert,
  ActivityIndicator,
  Linking,
  TouchableOpacity,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../constants/firebase';

export default function ItemDetailsScreen() {
  const { itemId, type } = useLocalSearchParams();
  const [item, setItem] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    loadItem();
  }, [itemId, type]);

  const loadItem = async () => {
    try {
      const collectionName = type === 'lost' ? 'lostItems' : 'foundItems';
      const docRef = doc(db, collectionName, itemId as string);
      const docSnap = await getDoc(docRef);

      if (docSnap.exists()) {
        setItem({ id: docSnap.id, ...docSnap.data() });
      } else {
        Alert.alert('Error', 'Item not found');
        router.back();
      }
    } catch (error: any) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCall = (phone: string) => {
    Linking.openURL(`tel:${phone}`);
  };

  const handleEmail = (email: string) => {
    Linking.openURL(`mailto:${email}`);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#1E90FF" />
      </View>
    );
  }

  if (!item) {
    return null;
  }

  const isLost = type === 'lost';
  const title = isLost ? item.itemName : item.itemDescription;
  const location = isLost ? item.location : item.locationFound;

  return (
    <ScrollView style={styles.container}>
      {item.imageUrls && item.imageUrls.length > 0 ? (
        <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
          {item.imageUrls.map((url: string, index: number) => (
            <Image key={index} source={{ uri: url }} style={styles.image} />
          ))}
        </ScrollView>
      ) : (
        <View style={[styles.image, styles.placeholderImage]}>
          <Text style={styles.placeholderText}>📦</Text>
        </View>
      )}

      <View style={styles.detailsCard}>
        <Text style={styles.itemTitle}>
          {isLost ? 'Lost' : 'Found'}: {title}
        </Text>

        {isLost && item.description && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Description</Text>
            <Text style={styles.description}>{item.description}</Text>
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Details</Text>
          
          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>
              {isLost ? 'Date Lost' : 'Date Found'}
            </Text>
            <Text style={styles.detailValue}>
              {isLost
                ? item.dateLost
                : item.createdAt?.toDate?.()?.toLocaleDateString?.() || 'Recently'}
            </Text>
          </View>

          <View style={styles.detailRow}>
            <Text style={styles.detailLabel}>Location</Text>
            <Text style={styles.detailValue}>{location}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Contact Information</Text>
          
          {(isLost ? item.contactPhone : item.contactPhone) && (
            <TouchableOpacity 
              style={styles.contactRow}
              onPress={() => handleCall(isLost ? item.contactPhone : item.contactPhone)}>
              <Text style={styles.contactIcon}>📞</Text>
              <View style={styles.contactInfo}>
                <Text style={styles.contactLabel}>Phone</Text>
                <Text style={styles.contactValue}>
                  {isLost ? item.contactPhone : item.contactPhone}
                </Text>
              </View>
              <Text style={styles.contactAction}>Call</Text>
            </TouchableOpacity>
          )}

          {(isLost ? item.contactEmail : item.contactEmail) && (
            <TouchableOpacity 
              style={styles.contactRow}
              onPress={() => handleEmail(isLost ? item.contactEmail : item.contactEmail)}>
              <Text style={styles.contactIcon}>✉️</Text>
              <View style={styles.contactInfo}>
                <Text style={styles.contactLabel}>Email</Text>
                <Text style={styles.contactValue}>
                  {isLost ? item.contactEmail : item.contactEmail}
                </Text>
              </View>
              <Text style={styles.contactAction}>Email</Text>
            </TouchableOpacity>
          )}

          {!isLost && item.userEmail && (
            <TouchableOpacity 
              style={styles.contactRow}
              onPress={() => handleEmail(item.userEmail)}>
              <Text style={styles.contactIcon}>👤</Text>
              <View style={styles.contactInfo}>
                <Text style={styles.contactLabel}>Posted by</Text>
                <Text style={styles.contactValue}>{item.userEmail}</Text>
              </View>
              <Text style={styles.contactAction}>Email</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>
      <View style={{ height: 100 }} />
    </ScrollView>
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
  image: {
    width: 400,
    height: 300,
    backgroundColor: '#2D3340',
  },
  placeholderImage: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    fontSize: 80,
  },
  detailsCard: {
    backgroundColor: '#1A1D26',
    padding: 24,
  },
  itemTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 24,
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  description: {
    fontSize: 16,
    color: '#FFFFFF',
    lineHeight: 24,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2D3340',
  },
  detailLabel: {
    fontSize: 16,
    color: '#7E8A99',
  },
  detailValue: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  contactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2D3340',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  contactIcon: {
    fontSize: 28,
    marginRight: 16,
  },
  contactInfo: {
    flex: 1,
  },
  contactLabel: {
    fontSize: 12,
    color: '#7E8A99',
    marginBottom: 4,
  },
  contactValue: {
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  contactAction: {
    fontSize: 14,
    color: '#1E90FF',
    fontWeight: '600',
  },
});