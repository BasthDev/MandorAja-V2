import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../lib/theme';
import type { Project } from '../../lib/types';
import { fetchProjects, getCurrentUserName, signOut } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import GradientHeader from '../../components/GradientHeader';
import ProjectCard from '../../components/ProjectCard';
import FadeSlideIn from '../../components/FadeSlideIn';
import ConfirmDialog from '../../components/ConfirmDialog';

export default function MandorHomeScreen() {
  const { signOut: authSignOut, profile } = useAuth();
  const [projects, setProjects] = React.useState<Project[] | null>(null);
  const [refreshing, setRefreshing] = React.useState(false);
  const [userName, setUserName] = React.useState('Mandor Lapangan');
  const [showLogoutConfirm, setShowLogoutConfirm] = React.useState(false);

  const refresh = React.useCallback(async () => {
    try {
      setProjects(await fetchProjects());
    } catch {
      setProjects([]);
    }
  }, []);

  React.useEffect(() => {
    let mounted = true;
    fetchProjects()
      .then((list) => {
        if (mounted) setProjects(list);
      })
      .catch(() => {
        if (mounted) setProjects([]);
      });
    getCurrentUserName().then((n) => {
      if (mounted && n) setUserName(n);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const handleLogout = async () => {
    await signOut();
    authSignOut();
    router.replace('/auth');
  };

  return (
    <View style={styles.container}>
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

      {projects === null ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={Colors.primaryRed} />
        </View>
      ) : projects.length === 0 ? (
        <View style={styles.center}>
          <FadeSlideIn beginY={16}>
            <View style={styles.empty}>
              <Ionicons name="construct-outline" size={64} color={Colors.primaryRed + '80'} />
              <Text style={styles.emptyTitle}>Belum ada tugas lapangan</Text>
              <Text style={styles.emptyDesc}>
                Proyek survei atau pengerjaan yang ditugaskan Admin akan muncul di sini.
              </Text>
            </View>
          </FadeSlideIn>
        </View>
      ) : (
        <FlatList
          data={projects}
          keyExtractor={(p) => p.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          renderItem={({ item }) => <ProjectCard project={item} />}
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
    </View>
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
