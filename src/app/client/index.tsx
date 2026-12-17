import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect, router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import {
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../../lib/theme';
import type { Project } from '../../lib/types';
import { fetchProjects, getCurrentUserName, peekProjects, signOut } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import GradientHeader from '../../components/GradientHeader';
import ProjectCard from '../../components/ProjectCard';
import FadeSlideIn from '../../components/FadeSlideIn';
import PressableButton from '../../components/PressableButton';
import ConfirmDialog from '../../components/ConfirmDialog';
import CreateProjectSheet from '../../components/CreateProjectSheet';

export default function ClientHomeScreen() {
  const { signOut: authSignOut, profile, refreshProfile } = useAuth();
  const [projects, setProjects] = useState<Project[] | null>(() => peekProjects());
  const [refreshing, setRefreshing] = useState(false);
  const [userName, setUserName] = useState(profile?.fullName ?? '');
  const sheetRef = useRef<BottomSheetModal>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const refresh = useCallback(async (force = false) => {
    try {
      const list = await fetchProjects(force ? { force: true } : undefined);
      setProjects(list);
    } catch {
      setProjects((prev) => prev ?? []);
    }
  }, []);

  useEffect(() => {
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
    useCallback(() => {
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

  const openProject = (p: Project) => {
    router.push({
      pathname: '/client/project/[id]',
      params: { id: p.id, data: JSON.stringify(p) },
    });
  };

  return (
    <LinearGradient colors={Colors.bgGradient} style={styles.container}>
      <GradientHeader
        title={userName}
        subtitle="Pantau progres proyek Anda"
        avatarText={userName.charAt(0).toUpperCase() || 'M'}
        avatarUrl={profile?.avatarUrl ?? null}
        trailing={
          <Pressable onPress={() => setShowLogoutConfirm(true)} style={styles.logoutBtn}>
            <Ionicons name="log-out-outline" size={22} color="#fff" />
          </Pressable>
        }
      />

      {projects === null ? (
        <View style={{ flex: 1 }} />
      ) : projects.length === 0 ? (
        <View style={styles.center}>
          <FadeSlideIn beginY={16}>
            <View style={styles.empty}>
              <Ionicons
                name="home-outline"
                size={64}
                color={Colors.primaryRed + '80'}
              />
              <Text style={styles.emptyTitle}>Belum ada proyek aktif</Text>
              <Text style={styles.emptyDesc}>
                Ajukan survei lokasi pertama Anda untuk mendapatkan estimasi RAB.
              </Text>
              <PressableButton
                onPress={() => sheetRef.current?.present()}
                style={{ marginTop: 20, paddingHorizontal: 24 }}
              >
                <Text style={styles.btnText}>Ajukan Survei Baru</Text>
              </PressableButton>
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
          renderItem={({ item, index }) => (
            <FadeSlideIn beginY={14} delay={Math.min(index * 50, 300)}>
              <ProjectCard project={item} onPress={() => openProject(item)} />
            </FadeSlideIn>
          )}
        />
      )}

      {projects !== null && projects.length > 0 && (
        <Pressable
          style={styles.fab}
          onPress={() => sheetRef.current?.present()}
        >
          <Ionicons name="add" size={22} color="#fff" />
          <Text style={styles.fabText}>Survei Baru</Text>
        </Pressable>
      )}

      <CreateProjectSheet ref={sheetRef} onSuccess={refresh} />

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
  btnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primaryRed,
    borderRadius: 28,
    paddingHorizontal: 20,
    paddingVertical: 14,
    elevation: 6,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  fabText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 14,
  },
});
