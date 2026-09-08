import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type Pet = {
  id: number;
  name: string;
  type: 'Dogs' | 'Cats';
  breed: string;
  age: string;
  location: string;
  emoji: string;
  color: string;
  favorite?: boolean;
};

const pets: Pet[] = [
  { id: 1, name: 'Milo', type: 'Dogs', breed: 'Golden Retriever', age: '2 years old', location: 'Paws & Care Shelter', emoji: '🐶', color: '#FBE0B8', favorite: true },
  { id: 2, name: 'Luna', type: 'Cats', breed: 'Domestic Shorthair', age: '1 year old', location: 'Whiskers Haven', emoji: '🐱', color: '#D9EBDD' },
  { id: 3, name: 'Biscuit', type: 'Dogs', breed: 'Corgi Mix', age: '3 years old', location: 'Happy Tails Rescue', emoji: '🐕', color: '#F6D2D4' },
];

const categories = [
  { label: 'All pets', icon: '🐾' },
  { label: 'Dogs', icon: '🐶' },
  { label: 'Cats', icon: '🐱' },
  { label: 'Rabbits', icon: '🐰' },
];

const normalize = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ');

export default function App() {
  const [selectedCategory, setSelectedCategory] = useState('All pets');
  const [search, setSearch] = useState('');
  const [favoriteIds, setFavoriteIds] = useState<number[]>([1]);

  const filteredPets = useMemo(() => {
    const queryTerms = normalize(search).split(' ').filter(Boolean);
    return pets.filter((pet) => {
      const matchesCategory = selectedCategory === 'All pets' || pet.type === selectedCategory;
      const searchableText = normalize(`${pet.name} ${pet.type} ${pet.breed} ${pet.age} ${pet.location}`);
      const matchesSearch = queryTerms.every((term) => searchableText.includes(term));
      return matchesCategory && matchesSearch;
    });
  }, [search, selectedCategory]);

  const hasSearch = normalize(search).length > 0;
  const visiblePets = filteredPets;
  const resultLabel = hasSearch || selectedCategory !== 'All pets'
    ? `${visiblePets.length} ${visiblePets.length === 1 ? 'pet' : 'pets'} found`
    : 'See all';

  const toggleFavorite = (petId: number) => {
    setFavoriteIds((current) => current.includes(petId)
      ? current.filter((id) => id !== petId)
      : [...current, petId]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>GOOD MORNING, FRIEND 🐾</Text>
            <Text style={styles.title}>Find your new{ '\n' }best friend.</Text>
          </View>
          <Pressable style={styles.profileButton} accessibilityLabel="Open profile" onPress={() => Alert.alert('Your profile', 'Profile settings will be available soon.') }><Text style={styles.profileEmoji}>😊</Text></Pressable>
        </View>

        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>⌕</Text>
          <TextInput value={search} onChangeText={setSearch} placeholder="Search by name, breed, or place" placeholderTextColor="#8E9A91" style={styles.searchInput} returnKeyType="search" autoCorrect={false} autoCapitalize="none" />
          {hasSearch ? <Pressable onPress={() => setSearch('')} style={styles.clearButton} accessibilityLabel="Clear search"><Text style={styles.clearText}>×</Text></Pressable> : null}
          <Pressable style={styles.slidersButton} accessibilityLabel="Search filters" onPress={() => Alert.alert('Search filters', 'Try selecting Dogs, Cats, or Rabbits below to narrow your results.') }><Text style={styles.slidersIcon}>☷</Text></Pressable>
        </View>

        <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>Meet your match</Text><Pressable onPress={() => { setSearch(''); setSelectedCategory('All pets'); }}><Text style={styles.sectionAction}>{resultLabel}</Text></Pressable></View>
        <View style={styles.featureCard}>
          <View style={styles.featureCopy}>
            <Text style={styles.featureKicker}>PET OF THE WEEK</Text>
            <Text style={styles.featureTitle}>Milo is ready{ '\n' }for a forever home.</Text>
            <Text style={styles.featureBody}>A gentle soul with a very big heart.</Text>
            <Pressable style={styles.primaryButton} onPress={() => { setSearch('Milo'); setSelectedCategory('All pets'); }}><Text style={styles.primaryButtonText}>Meet Milo  →</Text></Pressable>
          </View>
          <View style={styles.featurePetCircle}>
            <Text style={styles.featurePet}>🐶</Text>
            <View style={styles.sparkleOne}><Text>✦</Text></View>
            <View style={styles.sparkleTwo}><Text>✦</Text></View>
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryRow}>
          {categories.map((category) => {
            const active = selectedCategory === category.label;
            return <Pressable key={category.label} onPress={() => setSelectedCategory(category.label)} style={[styles.categoryChip, active && styles.categoryChipActive]}>
              <Text style={styles.categoryIcon}>{category.icon}</Text>
              <Text style={[styles.categoryText, active && styles.categoryTextActive]}>{category.label}</Text>
            </Pressable>;
          })}
        </ScrollView>

        <View style={styles.sectionHeading}><Text style={styles.sectionTitle}>Pets near you</Text><Text style={styles.locationText}>⌖ Manila</Text></View>
        {visiblePets.length > 0 ? visiblePets.map((pet) => (
          <Pressable key={pet.id} style={styles.petRow} onPress={() => Alert.alert(`${pet.name} is looking for a home`, `${pet.breed}\n${pet.age}\n\nContact ${pet.location} to arrange a friendly meet-and-greet.`)}>
            <View style={[styles.petAvatar, { backgroundColor: pet.color }]}><Text style={styles.petEmoji}>{pet.emoji}</Text></View>
            <View style={styles.petDetails}>
              <View style={styles.petNameLine}><Text style={styles.petName}>{pet.name}</Text><Text style={styles.petType}>{pet.type === 'Dogs' ? 'Dog' : 'Cat'}</Text></View>
              <Text style={styles.petBreed}>{pet.breed} · {pet.age}</Text>
              <Text style={styles.petLocation}>⌖ {pet.location}</Text>
            </View>
            <Pressable onPress={(event) => { event.stopPropagation(); toggleFavorite(pet.id); }} accessibilityLabel={favoriteIds.includes(pet.id) ? `Remove ${pet.name} from favorites` : `Save ${pet.name}`}><Text style={styles.heart}>{favoriteIds.includes(pet.id) ? '♥' : '♡'}</Text></Pressable>
          </Pressable>
        )) : <View style={styles.emptyState}><Text style={styles.emptyEmoji}>🐾</Text><Text style={styles.emptyTitle}>No matches just yet</Text><Text style={styles.emptyBody}>Try another name, breed, or category.</Text><Pressable style={styles.resetButton} onPress={() => { setSearch(''); setSelectedCategory('All pets'); }}><Text style={styles.resetButtonText}>Reset filters</Text></Pressable></View>}
      </ScrollView>

      <View style={styles.bottomNav}>
        <Pressable style={styles.navItem} onPress={() => { setSearch(''); setSelectedCategory('All pets'); }}><Text style={[styles.navIcon, styles.navActive]}>⌂</Text><Text style={[styles.navLabel, styles.navActive]}>Discover</Text></Pressable>
        <Pressable style={styles.navItem} onPress={() => { setSearch(''); setSelectedCategory('All pets'); Alert.alert('Saved pets', `${favoriteIds.length} pet${favoriteIds.length === 1 ? '' : 's'} saved so far.`); }}><Text style={styles.navIcon}>♡</Text><Text style={styles.navLabel}>Saved</Text></Pressable>
        <Pressable style={styles.addButton} accessibilityLabel="Add a pet" onPress={() => Alert.alert('Add a pet', 'A shelter submission form will be available soon.')}><Text style={styles.addButtonText}>＋</Text></Pressable>
        <Pressable style={styles.navItem} onPress={() => Alert.alert('Messages', 'Your shelter conversations will appear here.')}><Text style={styles.navIcon}>▣</Text><Text style={styles.navLabel}>Messages</Text></Pressable>
        <Pressable style={styles.navItem} onPress={() => Alert.alert('Your profile', 'Profile settings will be available soon.')}><Text style={styles.navIcon}>☻</Text><Text style={styles.navLabel}>Profile</Text></Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#FBFCF8' },
  content: { paddingHorizontal: 22, paddingTop: 18, paddingBottom: 105 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 23 },
  eyebrow: { color: '#7D8E80', fontSize: 11, fontWeight: '800', letterSpacing: 1.25, marginBottom: 8 },
  title: { color: '#20382B', fontSize: 31, lineHeight: 36, fontWeight: '800', letterSpacing: -0.7 },
  profileButton: { width: 49, height: 49, borderRadius: 18, backgroundColor: '#E2F0E3', alignItems: 'center', justifyContent: 'center' },
  profileEmoji: { fontSize: 25 },
  searchBox: { height: 54, borderRadius: 17, backgroundColor: '#F0F4EF', flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 7, marginBottom: 28 },
  searchIcon: { fontSize: 27, lineHeight: 28, color: '#607267', transform: [{ rotate: '-20deg' }] },
  searchInput: { flex: 1, color: '#294035', fontSize: 13, paddingHorizontal: 10 },
  clearButton: { width: 28, height: 40, alignItems: 'center', justifyContent: 'center' },
  clearText: { color: '#64816C', fontSize: 25, lineHeight: 28, fontWeight: '300' },
  slidersButton: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: '#D7E8D7' },
  slidersIcon: { color: '#356045', fontSize: 23, transform: [{ rotate: '90deg' }] },
  sectionHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  sectionTitle: { color: '#20382B', fontSize: 19, fontWeight: '800', letterSpacing: -0.2 },
  sectionAction: { color: '#66846E', fontSize: 13, fontWeight: '700' },
  featureCard: { minHeight: 190, borderRadius: 25, backgroundColor: '#DDECDD', overflow: 'hidden', flexDirection: 'row', marginBottom: 25 },
  featureCopy: { flex: 1, padding: 20, zIndex: 2 },
  featureKicker: { color: '#5D8064', fontSize: 10, fontWeight: '900', letterSpacing: 1.2, marginBottom: 9 },
  featureTitle: { color: '#234331', fontSize: 21, lineHeight: 24, fontWeight: '800', letterSpacing: -0.4 },
  featureBody: { color: '#607B66', fontSize: 11, marginTop: 7, maxWidth: 160 },
  primaryButton: { alignSelf: 'flex-start', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, backgroundColor: '#315D3D', marginTop: 14 },
  primaryButtonText: { color: '#FFFFFF', fontSize: 12, fontWeight: '800' },
  featurePetCircle: { width: 164, height: 164, borderRadius: 82, backgroundColor: '#C7DFC9', alignSelf: 'center', marginRight: -17, alignItems: 'center', justifyContent: 'center' },
  featurePet: { fontSize: 88, marginTop: 9 },
  sparkleOne: { position: 'absolute', top: 17, left: 22 },
  sparkleTwo: { position: 'absolute', bottom: 25, right: 20 },
  categoryRow: { gap: 9, paddingBottom: 29 },
  categoryChip: { height: 42, paddingHorizontal: 13, borderRadius: 14, borderWidth: 1, borderColor: '#E3EAE2', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', gap: 7 },
  categoryChipActive: { backgroundColor: '#315D3D', borderColor: '#315D3D' },
  categoryIcon: { fontSize: 17 },
  categoryText: { color: '#64756A', fontSize: 12, fontWeight: '700' },
  categoryTextActive: { color: '#FFFFFF' },
  locationText: { color: '#718579', fontSize: 12, fontWeight: '700' },
  petRow: { minHeight: 91, backgroundColor: '#FFFFFF', borderRadius: 20, padding: 11, marginBottom: 11, flexDirection: 'row', alignItems: 'center', shadowColor: '#9AA99E', shadowOpacity: 0.08, shadowRadius: 12, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  petAvatar: { width: 69, height: 69, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  petEmoji: { fontSize: 43 },
  petDetails: { flex: 1, marginLeft: 13 },
  petNameLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  petName: { color: '#27402F', fontSize: 16, fontWeight: '800' },
  petType: { color: '#7E9183', fontSize: 10, fontWeight: '700', backgroundColor: '#EFF4EF', paddingHorizontal: 7, paddingVertical: 3, borderRadius: 6 },
  petBreed: { color: '#6E7F73', fontSize: 11, marginTop: 5 },
  petLocation: { color: '#9AA89E', fontSize: 10, marginTop: 5 },
  heart: { color: '#E67872', fontSize: 25, paddingHorizontal: 5 },
  emptyState: { alignItems: 'center', paddingVertical: 28, backgroundColor: '#FFFFFF', borderRadius: 20 },
  emptyEmoji: { fontSize: 35, marginBottom: 8 },
  emptyTitle: { color: '#294332', fontWeight: '800', fontSize: 16 },
  emptyBody: { color: '#819087', marginTop: 5, fontSize: 12 },
  resetButton: { marginTop: 15, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 11, backgroundColor: '#E2F0E3' },
  resetButtonText: { color: '#315D3D', fontSize: 12, fontWeight: '800' },
  bottomNav: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 82, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#EDF1EC', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingHorizontal: 12 },
  navItem: { alignItems: 'center', justifyContent: 'center', width: 62, gap: 3 },
  navIcon: { color: '#9AAA9E', fontSize: 22, lineHeight: 23 },
  navLabel: { color: '#9AAA9E', fontSize: 9, fontWeight: '700' },
  navActive: { color: '#315D3D' },
  addButton: { width: 50, height: 50, borderRadius: 18, backgroundColor: '#F5A276', alignItems: 'center', justifyContent: 'center', marginTop: -24, shadowColor: '#D87C52', shadowOpacity: 0.25, shadowRadius: 9, shadowOffset: { width: 0, height: 5 }, elevation: 4 },
  addButtonText: { color: '#FFFFFF', fontSize: 29, fontWeight: '300', lineHeight: 32 },
});
