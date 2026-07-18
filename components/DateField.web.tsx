import { createElement } from 'react';

import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';

type Props = {
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
};

// `<input type="date">` is the pragmatic cross-browser picker on web —
// @react-native-community/datetimepicker ships no web build, and this
// `.web.tsx` file is what Metro/webpack resolve to instead of DateField.tsx
// when bundling for web, so that native package never enters the web
// bundle at all. Built via createElement (not JSX) since raw DOM tags
// aren't in React Native's JSX.IntrinsicElements typings.
export function DateField({ value, onChange }: Props) {
  return createElement('input', {
    type: 'date',
    value,
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    style: {
      fontFamily: SpotlightFonts.bodyBold,
      fontSize: 13,
      color: SpotlightColors.dark,
      border: '1.5px solid rgba(0,0,0,0.1)',
      borderRadius: 10,
      padding: '8px 10px',
      background: SpotlightColors.white,
    },
  });
}
