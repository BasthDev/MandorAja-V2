import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { getExpenseReceiptUrl } from '../lib/api';
import PhotoViewer from './PhotoViewer';

export default function ExpenseReceiptThumb({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let mounted = true;
    getExpenseReceiptUrl(path).then((u) => {
      if (mounted) setUrl(u);
    });
    return () => {
      mounted = false;
    };
  }, [path]);

  if (!url) {
    return <View style={styles.placeholder} />;
  }
  return (
    <>
      <Pressable onPress={() => setOpen(true)}>
        <Image source={{ uri: url }} style={styles.img} resizeMode="cover" />
      </Pressable>
      <PhotoViewer
        urls={[url]}
        index={0}
        visible={open}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  img: { width: 56, height: 56, borderRadius: 10, backgroundColor: '#F1F5F9' },
  placeholder: { width: 56, height: 56, borderRadius: 10, backgroundColor: '#F1F5F9' },
});
