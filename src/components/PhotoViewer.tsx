import { useState } from 'react';
import { Dimensions, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Carousel } from 'react-native-reanimated-carousel';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

export default function PhotoViewer({
  urls,
  index,
  visible,
  onClose,
}: {
  urls: string[];
  index: number;
  visible: boolean;
  onClose: () => void;
}) {
  const [current, setCurrent] = useState(index);

  return (
    <Modal
      visible={visible}
      transparent={false}
      animationType="fade"
      onShow={() => setCurrent(index)}
      onRequestClose={onClose}
    >
      <View style={styles.bg}>
        <Pressable style={styles.close} onPress={onClose}>
          <Ionicons name="close" size={28} color="#fff" />
        </Pressable>
        {visible ? (
          <>
            <Carousel
              style={{ width: SCREEN_W, height: SCREEN_H }}
              itemSize={SCREEN_W}
              data={urls}
              defaultIndex={current}
              onSnapToItem={setCurrent}
              renderItem={({ item }) => (
                <Image source={{ uri: item }} style={styles.image} resizeMode="contain" />
              )}
            />
            {urls.length > 1 ? (
              <View style={styles.counter} pointerEvents="none">
                <Text style={styles.counterText}>
                  {current + 1} / {urls.length}
                </Text>
              </View>
            ) : null}
          </>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  bg: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
  },
  close: {
    position: 'absolute',
    top: 50,
    right: 20,
    zIndex: 10,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.6)',
    // borderWidth: 1,
    // borderColor: 'rgba(255,255,255,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  counter: {
    position: 'absolute',
    bottom: 40,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
  },
  counterText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
});
