import React, { useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../lib/theme';
import type { Project, ProjectStatus } from '../lib/types';
import { PROJECT_STATUS_LABEL } from '../lib/types';

const STATUS_COLORS: Record<ProjectStatus, string> = {
  pending_survey: '#B45309',
  negotiating: '#1D4ED8',
  awaiting_dp: '#6D28D9',
  in_progress: '#0F766E',
  completed: '#15803D',
  cancelled: '#B91C1C',
};

interface Props {
  project: Project;
  onPress?: () => void;
}

export default function ProjectCard({ project, onPress }: Props) {
  const [scale] = useState(() => new Animated.Value(1));
  const color = STATUS_COLORS[project.status] ?? Colors.primaryRed;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      onPressIn={() =>
        onPress &&
        Animated.timing(scale, {
          toValue: 0.98,
          duration: 110,
          useNativeDriver: true,
        }).start()
      }
      onPressOut={() =>
        onPress &&
        Animated.timing(scale, {
          toValue: 1,
          duration: 110,
          useNativeDriver: true,
        }).start()
      }
    >
      <Animated.View style={[styles.card, { transform: [{ scale }] }]}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={1}>
            {project.title}
          </Text>
          <View style={[styles.badge, { backgroundColor: color + '1F' }]}>
            <Text style={[styles.badgeText, { color }]}>
              {PROJECT_STATUS_LABEL[project.status] ?? project.status}
            </Text>
          </View>
        </View>
        <View style={styles.metaRow}>
          <Ionicons name="pricetag-outline" size={14} color={Colors.textSecondary} />
          <Text style={styles.meta}>{project.category}</Text>
        </View>
        <View style={styles.metaRow}>
          <Ionicons name="location-outline" size={14} color={Colors.textSecondary} />
          <Text style={styles.meta} numberOfLines={1}>
            {project.address}
          </Text>
        </View>
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surfaceWhite,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.borderCard,
    padding: 16,
    marginBottom: 12,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: Colors.darkNavy,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  meta: {
    fontSize: 13,
    color: Colors.textSecondary,
    flexShrink: 1,
  },
});
