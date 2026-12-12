import { readFileSync } from 'node:fs';
import { extname, isAbsolute, resolve } from 'node:path';

const MIME_TYPES = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
};

const DEFAULT_GRADIENT_STOPS = [
  { offset: '0%', color: '#b57af9' },
  { offset: '30%', color: '#000000' },
  { offset: '60%', color: '#818cf8' },
  { offset: '80%', color: '#000000' },
  { offset: '100%', color: '#5dc8f9' },
];

function resolveIconSrc(src, basePath) {
  if (!src || src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:')) {
    return src;
  }
  const fullPath = isAbsolute(src) ? src : resolve(basePath || process.cwd(), src);
  const data = readFileSync(fullPath);
  const ext = extname(fullPath).slice(1).toLowerCase();
  const mime = MIME_TYPES[ext] ?? `image/${ext}`;
  return `data:${mime};base64,${data.toString('base64')}`;
}

export function makeSocialMediaButton(h, basePath) {
  return function SocialMediaButton({
    icon,
    text,
    backgroundColor = '#000000',
    textColor = '#f5f5f5',
    fontSize = 13,
    width = 130,
    height = 44,
    gradientStops = DEFAULT_GRADIENT_STOPS,
    gradientStrokeWidth = 2,
    borderColor = '#AAAAAA',
    iconSize = 18,
  }) {
    const safeId = `aurora-btn-${text.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()}`;
    const borderRadius = height / 2;

    const innerOffset = gradientStrokeWidth / 2 + 0.25;
    const innerW = width - innerOffset * 2;
    const innerH = height - innerOffset * 2;
    const innerRx = innerH / 2;

    const outerOffset = 0.25;
    const outerW = width - outerOffset * 2;
    const outerH = height - outerOffset * 2;
    const outerRx = outerH / 2;

    const resolvedIcon = resolveIconSrc(icon, basePath);

    return h(
      'div',
      {
        style: {
          position: 'relative',
          display: 'flex',
          width: '100%',
          height: '100%',
          backgroundColor,
          borderRadius,
          boxSizing: 'border-box',
        },
      },
      h(
        'svg',
        {
          width: String(width),
          height: String(height),
          viewBox: `0 0 ${width} ${height}`,
          overflow: 'visible',
          xmlns: 'http://www.w3.org/2000/svg',
          style: {
            position: 'absolute',
            top: 0,
            left: 0,
            overflow: 'visible',
          },
        },
        h(
          'defs',
          null,
          h(
            'linearGradient',
            {
              id: safeId,
              gradientUnits: 'objectBoundingBox',
              x1: '0',
              y1: '0',
              x2: '1',
              y2: '1',
            },
            ...gradientStops.map((stop) =>
              h('stop', { offset: stop.offset, stopColor: stop.color }),
            ),
            h('animateTransform', {
              attributeName: 'gradientTransform',
              type: 'rotate',
              from: '0 0.5 0.5',
              to: '360 0.5 0.5',
              dur: '8s',
              repeatCount: 'indefinite',
            }),
          ),
        ),
        h('rect', {
          x: String(innerOffset),
          y: String(innerOffset),
          width: String(innerW),
          height: String(innerH),
          rx: String(innerRx),
          ry: String(innerRx),
          fill: 'none',
          stroke: `url(#${safeId})`,
          strokeWidth: String(gradientStrokeWidth),
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
        h('rect', {
          x: String(outerOffset),
          y: String(outerOffset),
          width: String(outerW),
          height: String(outerH),
          rx: String(outerRx),
          ry: String(outerRx),
          fill: 'none',
          stroke: borderColor,
          strokeWidth: '0.5',
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
        }),
      ),
      h(
        'div',
        {
          style: {
            position: 'relative',
            display: 'flex',
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            flex: 1,
            width: '100%',
            height: '100%',
            paddingLeft: 12,
            paddingRight: 12,
            boxSizing: 'border-box',
          },
        },
        h('img', {
          src: resolvedIcon,
          width: iconSize,
          height: iconSize,
          alt: '',
          style: { flexShrink: 0, display: 'block', width: iconSize, height: iconSize },
        }),
        h(
          'span',
          {
            style: {
              fontFamily: 'Inter, sans-serif',
              fontWeight: 600,
              fontSize,
              color: textColor,
              lineHeight: 1,
              whiteSpace: 'nowrap',
            },
          },
          text,
        ),
      ),
    );
  };
}
