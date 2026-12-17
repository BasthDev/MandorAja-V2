import React from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../lib/theme';
import type { Project } from '../../lib/types';
import { fetchProjects, getCurrentUserName, peekProjects, signOut } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import GradientHeader from '../../components/GradientHeader';
import ProjectCard from '../../components/ProjectCard';
import FadeSlideIn from '../../components/FadeSlideIn';
import ConfirmDialog from '../../components/ConfirmDialog';
import { LinearGradient } from 'expo-linear-gradient';

export default function MandorHomeScreen() {
  const { signOut: authSignOut, profile, refreshProfile } = useAuth();
  const [projects, setProjects] = React.useState<Project[] | null>(() => peekProjects());
  const [refreshing, setRefreshing] = React.useState(false);
  const [userName, setUserName] = React.useState(profile?.fullName ?? '');
  const [showLogoutConfirm, setShowLogoutConfirm] = React.useState(false);
  const [filter, setFilter] = React.useState<'all' | 'pending_survey' | 'negotiating' | 'awaiting_dp' | 'in_progress' | 'completed'>('all');

  const refresh = React.useCallback(async (force = false) => {
    try {
      setProjects(await fetchProjects(force ? { force: true } : undefined));
    } catch {
      setProjects((prev) => prev ?? []);
    }
  }, []);

  React.useEffect(() => {
    let mounted = true;
    fetchProjects()
      .then((list) => {
        if (mounted) setProjects(list);
      })
      .catch(() => {
        if (mounted) setProjects((prev) => prev ?? []);
      });
    getCurrentUserName().then((n) => {
      if (mounted && n) setUserName(n);
    });
    return () => {
      mounted = false;
    };
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      refreshProfile();
    }, [refreshProfile]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh(true);
    setRefreshing(false);
  };

  const handleLogout = async () => {
    try {
      await signOut();
    } catch {
      // tetap lanjut ke auth screen meski signOut error
    }
    try {
      await authSignOut();
    } catch {
      // abaikan
    }
    router.replace('/auth');
  };

  const filteredProjects = React.useMemo(() => {
    if (!projects) return null;
    if (filter === 'all') return projects;
    return projects.filter((p) => p.status === filter);
  }, [projects, filter]);

  return (
    <LinearGradient
      colors={Colors.bgGradient}
      style={styles.container}
    >
      <GradientHeader
        title={userName}
        subtitle="Daftar survei & proyek berjalan (Mandor)"
        avatarText={userName.charAt(0).toUpperCase() || 'M'}
        avatarUrl={profile?.avatarUrl ?? null}
        trailing={
          <Pressable onPress={() => setShowLogoutConfirm(true)} style={styles.logoutBtn}>
            <Ionicons name="log-out-outline" size={22} color="#fff" />
          </Pressable>
        }
      />

      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {(
            [
              { key: 'all', label: 'Semua' },
              { key: 'pending_survey', label: 'Survei' },
              { key: 'negotiating', label: 'Negosiasi RAB' },
              { key: 'awaiting_dp', label: 'Menunggu DP' },
              { key: 'in_progress', label: 'Berjalan' },
              { key: 'completed', label: 'Selesai' },
            ] as const
          ).map((tab) => {
            const active = filter === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setFilter(tab.key)}
                style={[styles.filterChip, active && styles.filterChipActive]}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {filteredProjects === null ? (
        <View style={{ flex: 1 }} />
      ) : filteredProjects.length === 0 ? (
        <View style={styles.center}>
          <FadeSlideIn beginY={16}>
            <View style={styles.empty}>
              <Ionicons name="construct-outline" size={64} color={Colors.primaryRed + '80'} />
              <Text style={styles.emptyTitle}>Belum ada tugas lapangan</Text>
              <Text style={styles.emptyDesc}>
                Proyek survei atau pengerjaan yang sesuai filter akan muncul di sini.
              </Text>
            </View>
          </FadeSlideIn>
        </View>
      ) : (
        <FlatList
          data={filteredProjects}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          renderItem={({ item, index }) => (
            <FadeSlideIn beginY={14} delay={Math.min(index * 50, 300)}>
              <ProjectCard
                project={item}
                onPress={() =>
                  router.push({
                    pathname: '/mandor/project/[id]',
                    params: { id: item.id, data: JSON.stringify(item) },
                  })
                }
              />
            </FadeSlideIn>
          )}
        />
      )}

      <ConfirmDialog
        visible={showLogoutConfirm}
        title="Keluar dari Akun?"
        message="Apakah Anda yakin ingin keluar dari MandorAja?"
        confirmText="Keluar"
        destructive
        onConfirm={() => {
          setShowLogoutConfirm(false);
          handleLogout();
        }}
        onCancel={() => setShowLogoutConfirm(false)}
      />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.backgroundLight,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutBtn: {
    padding: 8,
  },
  list: {
    padding: 16,
  },
  filterBar: {
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  filterScroll: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
  },
  filterChipActive: {
    backgroundColor: Colors.primaryRed,
  },
  filterText: {
    fontSize: 13,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  filterTextActive: {
    color: '#fff',
  },
  empty: {
    alignItems: 'center',
    padding: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: Colors.darkNavy,
    marginTop: 16,
  },
  emptyDesc: {
    fontSize: 13,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: 6,
  },
});
