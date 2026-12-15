import React, { useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Colors } from '../lib/theme';

interface Props {
  length?: number;
  onChange: (code: string) => void;
  onComplete?: (code: string) => void;
}

export default function OtpPinInput({ length = 6, onChange, onComplete }: Props) {
  const [values, setValues] = useState<string[]>(Array(length).fill(''));
  const refs = useRef<(React.ComponentRef<typeof TextInput> | null)[]>([]);

  const notify = (next: string[]) => {
    const c = next.join('');
    onChange(c);
    if (c.length === length) onComplete?.(c);
  };

  const handleChange = (index: number, text: string) => {
    const digits = text.replace(/\D/g, '');
    const next = [...values];

    if (digits.length === 0) {
      next[index] = '';
    } else if (digits.length > 1) {
      // paste / fast multi-digit input: distribute starting at this box
      for (let i = 0; index + i < length; i++) {
        next[index + i] = i < digits.length ? digits[i] : '';
      }
      const focusIdx = Math.min(index + digits.length, length - 1);
      setValues(next);
      notify(next);
      refs.current[focusIdx]?.focus();
      return;
    } else {
      next[index] = digits;
      if (index < length - 1) refs.current[index + 1]?.focus();
    }

    setValues(next);
    notify(next);
  };

  const handleKeyPress = (index: number, e: { nativeEvent: { key: string } }) => {
    if (e.nativeEvent.key === 'Backspace' && values[index] === '' && index > 0) {
      const next = [...values];
      next[index - 1] = '';
      setValues(next);
      notify(next);
      refs.current[index - 1]?.focus();
    }
  };

  return (
    <View style={styles.row}>
      {Array.from({ length }).map((_, i) => (
        <TextInput
          key={i}
          ref={(r) => {
            refs.current[i] = r;
          }}
          value={values[i]}
          onChangeText={(t) => handleChange(i, t)}
          onKeyPress={(e) => handleKeyPress(i, e)}
          keyboardType="number-pad"
          maxLength={6}
          textAlign="center"
          style={styles.box}
          selectTextOnFocus
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  box: {
    width: 46,
    height: 56,
    borderWidth: 1,
    borderColor: '#E0E4EA',
    borderRadius: 12,
    fontSize: 20,
    fontWeight: '700',
    color: Colors.darkNavy,
    backgroundColor: '#fff',
  },
});
