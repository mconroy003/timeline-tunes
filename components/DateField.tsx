import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';

import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';

type Props = {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
};

function parseIsoDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// iOS/Android variant — this file is the one Metro resolves to on those
// platforms; DateField.web.tsx (a plain <input type="date">) is what web
// bundles instead, since this package ships no web build. Android's picker
// is an imperative OS dialog; iOS's is a component that renders inline once
// toggled open — different enough to need separate render paths rather than
// one shared JSX tree.
export function DateField({ value, onChange }: Props) {
  const [iosPickerOpen, setIosPickerOpen] = useState(false);
  const date = parseIsoDate(value);

  const openPicker = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: date,
        mode: 'date',
        onChange: (_event, selected) => {
          if (selected) onChange(toIsoDate(selected));
        },
      });
    } else {
      setIosPickerOpen((open) => !open);
    }
  };

  return (
    <View>
      <Pressable style={styles.field} onPress={openPicker}>
        <Text style={styles.fieldText}>📅 {value}</Text>
      </Pressable>
      {Platform.OS === 'ios' && iosPickerOpen ? (
        <DateTimePicker
          value={date}
          mode="date"
          display="spinner"
          onChange={(_event, selected) => {
            if (selected) onChange(toIsoDate(selected));
          }}
          style={styles.iosPicker}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.1)',
    borderRadius: 10,
    paddingVertical: 8,
    paddingHorizontal: 10,
    alignSelf: 'flex-start',
  },
  fieldText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: SpotlightColors.dark,
  },
  iosPicker: {
    alignSelf: 'stretch',
  },
});
