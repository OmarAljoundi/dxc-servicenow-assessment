const FONT_CDN = 'https://cdn.jsdelivr.net/fontsource/fonts';

export const AppTheme = {
  primary_color: '#032D42',
  accent_color: '#B8862F',
  neutral_colors: {
    use_hex_value: true,
    hex_value: '#EEF2F5'
  },
  shape: {
    selector_radius: '0.75rem',
    field_radius: '0.5rem',
    boxes_radius: '1rem',
    border_width: '1px'
  },
  fonts: [
    {
      name: 'Hanken Grotesk',
      faces: [
        {
          src: `${FONT_CDN}/hanken-grotesk:vf@latest/latin-wght-normal.woff2`,
          format: 'woff2',
          weight: '100 900',
          style: 'normal',
          display: 'swap',
          preload: true
        }
      ]
    },
    {
      name: 'Newsreader',
      faces: [
        {
          src: `${FONT_CDN}/newsreader:vf@latest/latin-wght-normal.woff2`,
          format: 'woff2',
          weight: '200 800',
          style: 'normal',
          display: 'swap',
          preload: true
        }
      ]
    }
  ]
};
