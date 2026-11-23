import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import PlaceCard from '../components/PlaceCard';
import T from '../components/T';
import Tabs from '../components/Tabs';
import { Masthead } from '../components/Layout';
import { CachedBanner, EmptyView, ErrorView, LoadingView } from '../components/StateViews';
import { useAuth } from '../context/AuthContext';
import ApiService from '../services/ApiService';
import { colors, gutter } from '../theme';
import { kategoriLabel } from '../utils/labels';

const SEGMENTS = [
  { key: 'popular', label: 'Terpopuler', testID: 'seg-popular' },
  { key: 'foryou', label: 'Cocok untukmu', testID: 'seg-foryou' },
  { key: 'gems', label: 'Hidden Gem', testID: 'seg-gems' },
];

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const today = () => {
  const d = new Date();
  return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]}`;
};

export default function HomeScreen({ navigation }) {
  const { user } = useAuth();
  const [seg, setSeg] = useState('popular');
  const [state, setState] = useState({ status: 'loading', items: [], cached: false, message: '' });
  const [refreshing, setRefreshing] = useState(false);
  const reqId = useRef(0);
  const minat = (user && user.minat) || [];

  const load = useCallback(async (key) => {
    const id = ++reqId.current;
    setState((s) => ({ ...s, status: 'loading' }));
    try {
      let res;
      if (key === 'popular') res = await ApiService.getPopular();
      else if (key === 'gems') res = await ApiService.getHiddenGems();
      else res = await ApiService.getForYou((user && user.minat) || []);
      if (id !== reqId.current) return;
      setState({ status: 'ok', items: res.items || [], cached: !!res._cached, message: '' });
    } catch (e) {
      if (id !== reqId.current) return;
      setState({ status: 'error', items: [], cached: false, message: e.message });
    }
  }, [user]);

  useEffect(() => {
    load(seg);
  }, [seg, load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load(seg);
    setRefreshing(false);
  };

  const open = (p) => navigation.navigate('PlaceDetail', { place: p });
  const noInterest = seg === 'foryou' && !minat.length;

  const intro = {
    popular: <T variant="small" color="ink2">Diurutkan dari skor ulasan tertinggi.</T>,
    gems: <T variant="small" color="ink2">Hidden Gem: dinilai tinggi, tapi belum banyak yang mengulas.</T>,
    foryou: (
      <T variant="small" color="ink2" numberOfLines={2}>
        {minat.length ? `Berdasarkan minatmu: ${minat.map(kategoriLabel).join(', ')}. ` : 'Mengikuti minat di Profil. '}
        <T variant="small" style={styles.link} onPress={() => navigation.navigate('Profil')} accessibilityRole="link">
          {minat.length ? 'Ubah' : 'Atur minat'}
        </T>
      </T>
    ),
  }[seg];

  let body;
  if (noInterest) {
    body = (
      <EmptyView icon="sparkles-outline" title="Pilih minatmu dulu"
        message="Rekomendasi Cocok Untukmu mengikuti minat yang kamu pilih di Profil."
        actionLabel="Atur minat" onAction={() => navigation.navigate('Profil')} />
    );
  } else if (state.status === 'loading' && !refreshing) body = <LoadingView label="Memuat tempat..." />;
  else if (state.status === 'error') body = <ErrorView message={state.message} onRetry={() => load(seg)} />;
  else if (!state.items.length) body = <EmptyView title="Belum ada tempat" message="Belum ada tempat untuk daftar ini." />;
  else {
    body = (
      <FlatList
        data={state.items}
        keyExtractor={(p) => p.id}
        contentContainerStyle={{ paddingBottom: 24 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.ink3} colors={[colors.brand]} />}
        renderItem={({ item, index }) => (
          <PlaceCard place={item} onPress={open} variant={index === 0 ? 'feature' : 'row'} last={index === state.items.length - 1} hideGem={seg === 'gems'}
            rank={seg === 'popular' ? index + 1 : undefined} />
        )}
      />
    );
  }

  return (
    <View style={styles.root}>
      <Masthead right={today()} />
      <Tabs items={SEGMENTS} value={seg} onChange={setSeg} />
      {state.cached && !noInterest ? <CachedBanner /> : null}
      {!noInterest ? <View style={styles.intro}>{intro}</View> : null}
      <View style={{ flex: 1 }}>{body}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  intro: { paddingHorizontal: gutter, paddingTop: 14 },
  link: { color: colors.ink, fontWeight: '600', textDecorationLine: 'underline' },
});

