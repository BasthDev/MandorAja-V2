import React, { useState } from 'react';
import { Image, ImageProps, StyleSheet, View } from 'react-native';

interface Props extends Omit<ImageProps, 'source'> {
  uri: string | null;
  placeholder?: React.ReactNode;
}

export default function FadeImage({ uri, placeholder, style, ...rest }: Props) {
  const [loaded, setLoaded] = useState(false);

  if (!uri) {
    return placeholder ? <>{placeholder}</> : null;
  }

  return (
    <View style={style}>
      {!loaded && placeholder ? (
        <View style={[StyleSheet.absoluteFill, { zIndex: 1 }]}>{placeholder}</View>
      ) : null}
      <Image
        {...rest}
        source={{ uri }}
        style={style}
        onLoad={() => setLoaded(true)}
      />
    </View>
  );
}
