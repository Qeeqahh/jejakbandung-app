import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Button from '../components/Button';
import Chip from '../components/Chip';
import Field from '../components/Field';
import PlaceCard from '../components/PlaceCard';
import T from '../components/T';
import Tabs from '../components/Tabs';
import { Sheet } from '../components/Layout';
import { CachedBanner, EmptyView, ErrorView, LoadingView } from '../components/StateViews';
import ApiService from '../services/ApiService';
import { colors, gutter, radius } from '../theme';
import { buildPlaceFilter } from '../utils/filters';
import { kategoriLabel } from '../utils/labels';

const BUDGETS = [
  { l: 'Gratis', v: 0 }, { l: '≤ Rp 50 rb', v: 50000 }, { l: '≤ Rp 100 rb', v: 100000 }, { l: '≤ Rp 300 rb', v: 300000 },
];
const DURASI = [{ l: '≤ 1 jam', v: 60 }, { l: '≤ 2 jam', v: 120 }, { l: '≤ 3 jam', v: 180 }];
const KAT_AKTIVITAS = ['alam', 'sejarah', 'kafe-foto', 'workshop-budaya', 'hiburan'];
const KAT_OLEH = ['makanan', 'kerajinan', 'fesyen'];
const FLAG_LABEL = {
  ramahAnak: 'Ramah anak', ramahLansia: 'Ramah lansia', transportUmum: 'Transportasi umum',
  ramahTuris: 'Ramah turis asing', tahan: 'Tahan ≥ 7 hari',
};
const NO_FLAGS = { ramahAnak: false, ramahLansia: false, transportUmum: false, ramahTuris: false, tahan: false };
const TIPE_TABS = [
  { key: 'aktivitas', label: 'Aktivitas Seru', testID: 'tipe-aktivitas' },
  { key: 'oleh-oleh', label: 'Oleh-oleh', testID: 'tipe-oleh' },
];

function Group({ title, children }) {
  return (
    <View style={{ marginTop: 20 }}>
      <T variant="label" style={{ marginBottom: 12 }}>{title}</T>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}

export default function SearchScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [tipe, setTipe] = useState('aktivitas');
  const [q, setQ] = useState('');
  const [budget, setBudget] = useState(null);
  const [durasi, setDurasi] = useState(null);
  const [kategori, setKategori] = useState(null);
  const [flags, setFlags] = useState(NO_FLAGS);
  const [sheet, setSheet] = useState(false);
  const [state, setState] = useState({ status: 'loading', items: [], cached: false, message: '' });
  const reqId = useRef(0);
  const isAkt = tipe === 'aktivitas';

  const filter = useMemo(
    () => buildPlaceFilter({
      tipe, kategori: kategori || undefined, maxBudget: budget === null ? undefined : budget,
      maxDurasi: isAkt && durasi !== null ? durasi : undefined,
      ramahAnak: isAkt && flags.ramahAnak, ramahLansia: isAkt && flags.ramahLansia,
      transportUmum: flags.transportUmum, ramahTuris: flags.ramahTuris,
      minDayaTahan: tipe === 'oleh-oleh' && flags.tahan ? 7 : undefined, q,
    }),
    [tipe, isAkt, kategori, budget, durasi, flags, q]
  );

  const load = useCallback(async () => {
    const id = ++reqId.current;
    setState((s) => ({ ...s, status: 'loading' }));
    try {
      const res = await ApiService.getPlaces({ perPage: 30, sort: '-skor_rating,-jumlah_ulasan', filter });
      if (id !== reqId.current) return;
      setState({ status: 'ok', items: res.items || [], cached: !!res._cached, message: '' });
    } catch (e) {
      if (id !== reqId.current) return;
      setState({ status: 'error', items: [], cached: false, message: e.message });
    }
  }, [filter]);

  useEffect(() => {
    const t = setTimeout(load, 350); // jeda singkat agar tidak memanggil API di tiap ketikan
    return () => clearTimeout(t);
  }, [load]);

  const toggle = (k) => setFlags((f) => ({ ...f, [k]: !f[k] }));
  const switchTipe = (t) => {
    setTipe(t);
    setKategori(null);
    setDurasi(null);
  };
  const resetFilters = () => {
    setBudget(null);
    setDurasi(null);
    setFlags(NO_FLAGS);
  };

  // Filter di sheet yang sedang aktif (kategori punya barisnya sendiri).
  const active = [];
  const b = BUDGETS.find((x) => x.v === budget);
  if (b) active.push({ key: 'budget', label: b.l, clear: () => setBudget(null) });
  const d = isAkt && DURASI.find((x) => x.v === durasi);
  if (d) active.push({ key: 'durasi', label: d.l, clear: () => setDurasi(null) });
  Object.keys(FLAG_LABEL).forEach((k) => {
    const applies = k === 'tahan' ? !isAkt : k === 'ramahAnak' || k === 'ramahLansia' ? isAkt : true;
    if (applies && flags[k]) active.push({ key: k, label: FLAG_LABEL[k], clear: () => toggle(k) });
  });

  let body;
  if (state.status === 'loading') body = <LoadingView label="Mencari..." />;
  else if (state.status === 'error') body = <ErrorView message={state.message} onRetry={load} />;
  else if (!state.items.length)
    body = (
      <EmptyView icon="search-outline" title="Tidak ada hasil" message="Coba longgarkan filter atau ubah kata kunci."
        actionLabel={active.length || kategori ? 'Hapus semua filter' : undefined}
        onAction={() => { resetFilters(); setKategori(null); }} />
    );
  else
    body = (
      <FlatList
        data={state.items}
        keyExtractor={(p) => p.id}
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: 24 }}
        renderItem={({ item, index }) => (
          <PlaceCard place={item} last={index === state.items.length - 1}
            onPress={(p) => navigation.navigate('PlaceDetail', { place: p })} />
        )}
      />
    );

  return (
    <View style={styles.root}>
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: gutter }}>
        <Field
          icon="search"
          placeholder='Cari, mis. "wisata murah buat anak"'
          value={q}
          onChangeText={setQ}
          returnKeyType="search"
          autoCorrect={false}
          testID="input-search"
          accessibilityLabel="Cari tempat"
          style={{ marginBottom: 4 }}
        />
      </View>
      <Tabs items={TIPE_TABS} value={tipe} onChange={switchTipe} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={styles.quick}>
        <Pressable
          onPress={() => setSheet(true)}
          accessibilityRole="button"
          accessibilityLabel={`Filter${active.length ? `, ${active.length} aktif` : ''}`}
          style={({ pressed }) => [styles.filterBtn, active.length && styles.filterOn, pressed && { opacity: 0.8 }]}
          testID="btn-filter"
        >
          <Ionicons name="options-outline" size={16} color={colors.ink} />
          <T variant="small" style={{ marginLeft: 6, fontWeight: '600', color: colors.ink }}>
            {active.length ? `Filter ${active.length}` : 'Filter'}
          </T>
        </Pressable>
        {active.map((a) => <Chip key={a.key} label={a.label} onRemove={a.clear} />)}
        <View style={styles.vrule} />
        {(isAkt ? KAT_AKTIVITAS : KAT_OLEH).map((k) => (
          <Chip key={k} label={kategoriLabel(k)} selected={kategori === k} onPress={() => setKategori(kategori === k ? null : k)} testID={`kat-${k}`} />
        ))}
      </ScrollView>


      <View style={styles.countRow}>
        <T variant="small" color="ink3">
          {state.status === 'ok' ? `${state.items.length} tempat, urut skor tertinggi` : ' '}
        </T>
      </View>
      {state.cached ? <CachedBanner /> : null}
      <View style={{ flex: 1 }}>{body}</View>

      <Sheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title="Filter"
        footer={(
          <>
            <Button title="Atur ulang" variant="secondary" onPress={resetFilters} style={{ flex: 1 }} disabled={!active.length} />
            <Button title={state.status === 'ok' ? `Lihat ${state.items.length} tempat` : 'Lihat hasil'} onPress={() => setSheet(false)} style={{ flex: 1.4 }} />
          </>
        )}
      >
        <Group title="Budget per orang">
          {BUDGETS.map((x) => (
            <Chip key={x.l} label={x.l} selected={budget === x.v} onPress={() => setBudget(budget === x.v ? null : x.v)} />
          ))}
        </Group>
        {isAkt ? (
          <Group title="Durasi kunjungan">
            {DURASI.map((x) => (
              <Chip key={x.l} label={x.l} selected={durasi === x.v} onPress={() => setDurasi(durasi === x.v ? null : x.v)} />
            ))}
          </Group>
        ) : null}
        <Group title={isAkt ? 'Cocok untuk' : 'Kebutuhan'}>
          {isAkt ? (
            <>
              <Chip label="Ramah anak" selected={flags.ramahAnak} onPress={() => toggle('ramahAnak')} />
              <Chip label="Ramah lansia" selected={flags.ramahLansia} onPress={() => toggle('ramahLansia')} />
            </>
          ) : (
            <Chip label="Tahan ≥ 7 hari" selected={flags.tahan} onPress={() => toggle('tahan')} />
          )}
          <Chip label="Ramah turis asing" selected={flags.ramahTuris} onPress={() => toggle('ramahTuris')} />
        </Group>
        <Group title="Akses">
          <Chip label="Transportasi umum" selected={flags.transportUmum} onPress={() => toggle('transportUmum')} />
        </Group>
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.paper },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  quick: { paddingHorizontal: gutter, paddingTop: 16, alignItems: 'flex-start' },
  filterBtn: {
    flexDirection: 'row', alignItems: 'center', minHeight: 36, paddingHorizontal: 12, borderRadius: radius.sm,
    borderWidth: 1, borderColor: colors.lineStrong, backgroundColor: colors.paper, marginRight: 8,
  },
  filterOn: { borderColor: colors.ink },
  vrule: { width: 1, height: 20, backgroundColor: colors.lineStrong, marginLeft: 4, marginRight: 12, marginTop: 8 },
  countRow: { paddingHorizontal: gutter, paddingTop: 8, paddingBottom: 4 },
});
