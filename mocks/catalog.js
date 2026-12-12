// Вымышленные песни и исполнители для локальной демонстрации.
const groups = [
  ['Тихий берег', 'Свет над водой', [
    ['Первый свет', 'C', 84, 'Сквозь туман пробьётся первый свет', 'Ты ведёшь меня к рассвету'],
    ['Тихая гавань', 'G', 72, 'Тихий берег ждёт меня вдали', 'В мире Твоём я найду покой'],
    ['Над водой', 'D', 96, 'Ветер рисует круги на воде', 'Голос Твой слышен в тишине'],
  ]],
  ['Северный хор', 'Дорога домой', [
    ['Дорога домой', 'A', 104, 'Пусть дорога вьётся вдоль холмов', 'Ты хранишь меня в дороге'],
    ['У открытых дверей', 'F', 76, 'На пороге вижу тёплый свет', 'В доме Твоём есть место для всех'],
    ['Первый свет (хор)', 'C', 88, 'Сквозь туман пробьётся первый свет', 'Ты ведёшь меня к рассвету'],
  ]],
  ['Мелодии утра', 'День начинается', [
    ['Снова утро', 'E', 108, 'Утро будит сонные дома', 'Всё дышащее славит Тебя'],
    ['Голос надежды', 'Dm', 68, 'Даже ночью слышу голос Твой', 'Надежда крепче долгой тьмы'],
    ['Среди полей', 'G', 92, 'Ветер гнёт колосья до земли', 'Ты даёшь земле её плоды'],
  ]],
  ['Ровный шаг', 'На высоте', [
    ['Выше облаков', 'Bm', 116, 'Выше облаков сияет день', 'Твоя любовь превыше гор'],
    ['Между гор', 'Am', 80, 'Между гор проходит узкий путь', 'С Тобой могу я сделать шаг'],
    ['Достаточно света', 'D', 100, 'Даже малой искры нам довольно', 'Твой свет мы понесём другим'],
  ]],
]

const demoId = (kind, index) => `00000000-0000-4000-800${kind}-${String(index + 1).padStart(12, '0')}`
const language = { id: demoId(4, 0), code: 'ru', name: 'Русский' }
const chords = {
  C: ['C', 'G'], G: ['G', 'D'], D: ['D', 'A'], A: ['A', 'E'], F: ['F', 'C'],
  E: ['E', 'B'], Dm: ['Dm', 'Am'], Bm: ['Bm', 'F#m'], Am: ['Am', 'Em'],
}

function documentFor(musicalKey, verse, chorus) {
  const sections = [['Куплет', verse], ['Припев', chorus]].map(([label, text], index) => ({
    id: demoId(5, index),
    label,
    lines: [{
      id: demoId(6, index),
      text,
      chords: chords[musicalKey].map((symbol, chordIndex) => ({ symbol, position: chordIndex * 12 })),
    }],
  }))
  return {
    schemaVersion: 1,
    sections,
    performanceOrder: sections.map((section, index) => ({ id: demoId(7, index), sectionId: section.id })),
  }
}

const artists = groups.map(([name, , tracks], index) => ({
  id: demoId(1, index), name, songCount: tracks.length,
}))

const songs = groups.flatMap(([, , tracks], groupIndex) => tracks.map(([title, musicalKey, bpm, verse, chorus]) => ({
  title, musicalKey, bpm, verse, chorus, artist: artists[groupIndex],
}))).map(({ title, musicalKey, bpm, verse, chorus, artist }, index) => ({
  id: demoId(3, index),
  publicId: 1001 + index,
  slug: `demo-${1001 + index}`,
  title, musicalKey, bpm,
  artistId: artist.id,
  artistName: artist.name,
  languageId: language.id,
  languageName: language.name,
  timeSignature: '4/4',
  version: 1,
  document: documentFor(musicalKey, verse, chorus),
  documentMode: 'own',
  isCover: index === 5,
  isTranslation: false,
}))

function summarizeSong({ id, publicId, slug, title, artistId, artistName, languageId, languageName, musicalKey }) {
  return { id, publicId, slug, title, artistId, artistName, languageId, languageName, musicalKey }
}

const songSummaries = songs.map(summarizeSong)
const albums = groups.map(([, title], index) => ({
  id: demoId(2, index),
  title,
  artistId: artists[index].id,
  artistName: artists[index].name,
  releaseYear: 2023 + index,
}))

const relation = { original: songs[0], cover: songs[5] }

export { albums, artists, language, relation, songs, songSummaries }
