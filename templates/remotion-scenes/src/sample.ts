import type {VideoProps, Word} from './types';

/** Spread a sentence's words evenly over [startMs, endMs] — only for the sample props. */
const wordsFor = (text: string, startMs: number, endMs: number): Word[] => {
  const ws = text.split(/\s+/).filter(Boolean);
  const step = (endMs - startMs - 300) / ws.length;
  return ws.map((t, i) => ({text: t, startMs: Math.round(startMs + 150 + i * step), endMs: Math.round(startMs + 150 + (i + 0.85) * step)}));
};

const lines: Array<[string, number, number]> = [
  ['Why do rents in Europe keep rising?', 0, 3000],
  ['Since 2019, the average rent is up forty-one percent.', 3000, 6500],
  ['House prices rose even faster than rents.', 6500, 11000],
  ['But the picture is very different from country to country.', 11000, 15000],
  ['The central bank kept its main rate unchanged.', 15000, 18500],
  ['Nobody expected inflation to come back this fast.', 18500, 22000],
  ['Three things drive the squeeze.', 22000, 26000],
  ['It took twenty-five years to get here.', 26000, 30000],
  ['Ports and supply chains tell the same story.', 30000, 33500],
  ['And construction has barely kept up.', 33500, 37000],
];

export const SAMPLE_PROPS: VideoProps = {
  fps: 30,
  audio: null,
  music: null,
  captions: true,
  words: lines.flatMap(([t, a, b]) => wordsFor(t, a, b)),
  scenes: [
    {id: 's1', type: 'title', startMs: 0, endMs: 3000, props: {kicker: 'Europe · Housing', title: 'Why rents keep rising'}},
    {id: 's2', type: 'bignumber', startMs: 3000, endMs: 6500, props: {value: 41, decimals: 0, prefix: '', suffix: '%', label: 'rent increase since 2019', source: 'Eurostat, HICP actual rentals (illustrative)'}},
    {
      id: 's3',
      type: 'linechart',
      startMs: 6500,
      endMs: 11000,
      props: {
        title: 'House prices outran rents',
        unit: 'Index, 2015 = 100',
        source: 'Eurostat (illustrative sample data)',
        highlight: 'House prices',
        series: [
          {name: 'House prices', points: [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025].map((x, i) => ({x: String(x), y: [100, 104, 109, 114, 120, 126, 136, 146, 144, 150, 158][i]}))},
          {name: 'Rents', points: [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025].map((x, i) => ({x: String(x), y: [100, 101, 103, 104, 106, 107, 109, 111, 114, 118, 121][i]}))},
          {name: 'Wages', points: [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025].map((x, i) => ({x: String(x), y: [100, 102, 104, 107, 109, 110, 114, 118, 123, 128, 132][i]}))},
        ],
      },
    },
    {
      id: 's4',
      type: 'bars',
      startMs: 11000,
      endMs: 15000,
      props: {
        title: 'Real house prices, change since 2019',
        unit: '%',
        source: 'OECD (illustrative sample data)',
        highlight: 'Portugal',
        items: [
          {label: 'Portugal', value: 38.2},
          {label: 'Hungary', value: 31.5},
          {label: 'Netherlands', value: 22.4},
          {label: 'Poland', value: 18.9},
          {label: 'France', value: 2.1},
          {label: 'Germany', value: -6.3},
          {label: 'Sweden', value: -9.8},
        ],
      },
    },
    {id: 's5', type: 'headline', startMs: 15000, endMs: 18500, props: {headline: 'Central bank keeps key interest rates unchanged', outlet: 'Central bank press release', date: '2026-09-11'}},
    {id: 's6', type: 'quote', startMs: 18500, endMs: 22000, props: {quote: 'Housing is where inflation hides longest — it shows up late and leaves last.', author: 'Sample Economist', source: 'Illustrative quote'}},
    {id: 's7', type: 'bullets', startMs: 22000, endMs: 26000, props: {title: 'Three forces behind the squeeze', items: ['Cheap money pushed up what buyers could pay', 'Construction fell behind household formation', 'Short-term rentals took homes off the market']}},
    {
      id: 's8',
      type: 'timeline',
      startMs: 26000,
      endMs: 30000,
      props: {
        title: 'How we got here',
        events: [
          {date: '1999', label: 'Euro launched'},
          {date: '2008', label: 'Financial crisis'},
          {date: '2015', label: 'Negative rates'},
          {date: '2022', label: 'Rate hikes begin'},
          {date: '2025', label: 'Rents at record high'},
        ],
      },
    },
    {id: 's9', type: 'image', startMs: 30000, endMs: 33500, props: {src: 'sample/still.jpg', caption: 'Rotterdam, Europe’s largest port', motion: 'push-in'}},
    {id: 's10', type: 'video', startMs: 33500, endMs: 37000, props: {src: 'sample/clip.mp4', caption: 'Construction output is flat'}},
  ],
};
