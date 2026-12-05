import { parseBold } from '@/domain/review';
import { fonts } from '@/theme/tokens';

import { Text, type TextProps } from './Text';

/** 감상평 — 줄바꿈 그대로, `**굵게**` 만 굵게 (PLANNING §4.8 기본 서식) */
export function BodyText({
  children,
  ...rest
}: Omit<TextProps, 'children'> & { children: string }) {
  return (
    <Text {...rest}>
      {parseBold(children).map((s, i) =>
        s.bold ? (
          <Text
            key={i}
            variant={rest.variant}
            color={rest.color}
            style={{ fontFamily: fonts.sansBold }}>
            {s.text}
          </Text>
        ) : (
          s.text
        ),
      )}
    </Text>
  );
}
