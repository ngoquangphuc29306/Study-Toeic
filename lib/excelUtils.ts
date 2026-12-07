import * as XLSX from 'xlsx';
import type { Collection, Topic, Vocabulary } from './types';
import { getLocalDateKey } from './date/localDate';
import { sanitizeCellForSpreadsheet } from './spreadsheetSafety';

export type VocabularyExportScope =
  | { type: 'all' }
  | {
      type: 'collection';
      collectionId: string;
      collectionTitle: string;
    }
  | {
      type: 'section';
      sectionId: string;
      sectionTitle: string;
      collectionTitle?: string;
    };

export interface VocabularyExportOptions {
  vocabularies: readonly Vocabulary[];
  topics: readonly Topic[];
  collections: readonly Collection[];
  scope: VocabularyExportScope;
}

export const VOCABULARY_EXPORT_HEADERS = [
  'Từ vựng',
  'IPA-UK',
  'IPA-US',
  'Loại từ',
  'Meaning',
  'Example',
  'Example_vi',
  'Từ đồng nghĩa',
  'Cụm từ',
  'Ghi chú',
  'Học phần',
  'Bộ sưu tập',
] as const;

export type VocabularyExportMatrix = string[][];

function toExportCell(value: string | null | undefined): string {
  return sanitizeCellForSpreadsheet(value ?? '');
}

/** Return the vocabulary IDs covered by a requested export scope. */
export function filterVocabulariesByExportScope(
  options: VocabularyExportOptions
): Vocabulary[] {
  const { vocabularies, topics, scope } = options;
  const topicIds = new Set<string>();

  if (scope.type === 'section') {
    topicIds.add(scope.sectionId);
  } else if (scope.type === 'collection') {
    topics.forEach((topic) => {
      if (topic.collection_id === scope.collectionId) {
        topicIds.add(topic.id);
      }
    });
  }

  const seenVocabularyIds = new Set<string>();

  return vocabularies.filter((vocabulary) => {
    if (seenVocabularyIds.has(vocabulary.id)) return false;
    if (scope.type !== 'all' && !topicIds.has(vocabulary.topic_id)) return false;

    seenVocabularyIds.add(vocabulary.id);
    return true;
  });
}

/** Build the single shared row matrix used by all Excel export scopes. */
export function buildVocabularyExportMatrix(
  options: VocabularyExportOptions
): VocabularyExportMatrix {
  const { topics, collections } = options;
  const topicsById = new Map(topics.map((topic) => [topic.id, topic]));
  const collectionsById = new Map(collections.map((collection) => [collection.id, collection]));

  const rows = filterVocabulariesByExportScope(options).map((vocabulary) => {
    const topic = topicsById.get(vocabulary.topic_id);
    const collection = topic?.collection_id
      ? collectionsById.get(topic.collection_id)
      : undefined;

    return [
      toExportCell(vocabulary.word),
      toExportCell(vocabulary.phonetic_uk),
      toExportCell(vocabulary.phonetic_us),
      toExportCell(vocabulary.part_of_speech),
      toExportCell(vocabulary.meaning),
      toExportCell(vocabulary.example),
      toExportCell(vocabulary.example_translation),
      toExportCell(vocabulary.synonyms),
      toExportCell(vocabulary.collocations),
      toExportCell(vocabulary.note),
      toExportCell(topic?.title),
      toExportCell(collection?.title),
    ];
  });

  return [Array.from(VOCABULARY_EXPORT_HEADERS), ...rows];
}

/** Sanitize a human title before putting it into a downloaded filename. */
export function sanitizeExcelFilename(title: string): string {
  const sanitized = title
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, ' ')
    .replace(/\s+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/\.+$/g, '')
    .slice(0, 80);

  return sanitized || 'Untitled';
}

export function buildVocabularyExportFilename(
  scope: VocabularyExportScope,
  date: Date = new Date()
): string {
  const scopeTitle = scope.type === 'all'
    ? 'All_Vocabulary'
    : scope.type === 'collection'
      ? `Collection_${scope.collectionTitle}`
      : `Section_${scope.sectionTitle}`;

  return `EasyTOEIC_${sanitizeExcelFilename(scopeTitle)}_${getLocalDateKey(date)}.xlsx`;
}

/**
 * Export the already-loaded client snapshot to one XLSX workbook.
 * Returns the number of vocabulary rows exported, excluding the header row.
 */
export function exportVocabulariesToExcel(options: VocabularyExportOptions): number {
  const matrix = buildVocabularyExportMatrix(options);
  if (matrix.length === 1) return 0;

  const worksheet = XLSX.utils.aoa_to_sheet(matrix);
  worksheet['!cols'] = [
    { wch: 20 },
    { wch: 16 },
    { wch: 16 },
    { wch: 14 },
    { wch: 35 },
    { wch: 45 },
    { wch: 45 },
    { wch: 30 },
    { wch: 35 },
    { wch: 28 },
    { wch: 24 },
    { wch: 24 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Vocabulary');
  XLSX.writeFile(workbook, buildVocabularyExportFilename(options.scope));

  return matrix.length - 1;
}

export interface ParsedVocabRow {
  word: string;
  phonetic_uk?: string;
  phonetic_us?: string;
  part_of_speech?: string;
  meaning: string;
  example?: string;
  example_translation?: string;
  synonyms?: string;
  collocations?: string;
  note?: string;
  isValid: boolean;
  validationError?: string;
}

// Function to parse uploaded Excel / CSV file
export async function parseExcelFile(file: File): Promise<ParsedVocabRow[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        if (!data) {
          reject(new Error('Không thể đọc dữ liệu file'));
          return;
        }

        const workbook = XLSX.read(data, { type: 'binary' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];

        // Convert worksheet to raw json array
        const rawJson: Record<string, unknown>[] = XLSX.utils.sheet_to_json(worksheet, { defval: '' });

        const results: ParsedVocabRow[] = rawJson.map((row) => {
          // Find matching values by normalized header keys
          let word = '';
          let phonetic_uk = '';
          let phonetic_us = '';
          let part_of_speech = 'noun';
          let meaning = '';
          let example = '';
          let example_translation = '';
          let synonyms = '';
          let collocations = '';
          let note = '';

          Object.keys(row).forEach((key) => {
            const val = String(row[key] || '').trim();
            const normalizedKey = key
              .trim()
              .toLowerCase()
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .replace(/đ/g, 'd')
              .replace(/[^a-z0-9]/g, '');

            if (
              normalizedKey === 'tuvung' ||
              normalizedKey === 'word' ||
              normalizedKey === 'vocabulary'
            ) {
              word = val;
            } else if (
              normalizedKey === 'ipauk' ||
              normalizedKey === 'phoneticuk' ||
              normalizedKey === 'uk'
            ) {
              phonetic_uk = val;
            } else if (
              normalizedKey === 'ipkus' ||
              normalizedKey === 'ipaus' ||
              normalizedKey === 'phoneticus' ||
              normalizedKey === 'us'
            ) {
              phonetic_us = val;
            } else if (
              normalizedKey === 'meaning' ||
              normalizedKey === 'nghia' ||
              normalizedKey === 'nghiatiengviet'
            ) {
              meaning = val;
            } else if (normalizedKey === 'example' || normalizedKey === 'vidu') {
              example = val;
            } else if (
              normalizedKey === 'examplevi' ||
              normalizedKey === 'viduvi' ||
              normalizedKey === 'dichvidu' ||
              normalizedKey === 'dichnghia'
            ) {
              example_translation = val;
            } else if (
              normalizedKey === 'tudongnghia' ||
              normalizedKey === 'dongnghia' ||
              normalizedKey === 'synonyms' ||
              normalizedKey === 'synonym'
            ) {
              synonyms = val;
            } else if (
              normalizedKey === 'cumtu' ||
              normalizedKey === 'collocations' ||
              normalizedKey === 'phrases' ||
              normalizedKey === 'phrase'
            ) {
              collocations = val;
            } else if (
              normalizedKey === 'loaitu' ||
              normalizedKey === 'partofspeech' ||
              normalizedKey === 'pos'
            ) {
              if (val) part_of_speech = val.toLowerCase();
            } else if (normalizedKey === 'ghichu' || normalizedKey === 'note') {
              note = val;
            }
          });

          const isValid = word.length > 0 && meaning.length > 0;
          let validationError: string | undefined;

          if (!word) {
            validationError = 'Thiếu từ vựng tiếng Anh';
          } else if (!meaning) {
            validationError = 'Thiếu nghĩa Tiếng Việt';
          }

          return {
            word,
            phonetic_uk: phonetic_uk || undefined,
            phonetic_us: phonetic_us || undefined,
            part_of_speech: part_of_speech || 'noun',
            meaning,
            example: example || undefined,
            example_translation: example_translation || undefined,
            synonyms: synonyms || undefined,
            collocations: collocations || undefined,
            note: note || undefined,
            isValid,
            validationError,
          };
        });

        resolve(results.filter((r) => r.word || r.meaning)); // Filter out blank empty rows
      } catch (err) {
        reject(err);
      }
    };

    reader.onerror = (error) => reject(error);
    reader.readAsBinaryString(file);
  });
}

// Function to generate and download sample Excel Template
export function downloadExcelTemplate(): void {
  const headers = [
    'Từ vựng',
    'IPA-UK',
    'IPA-US',
    'Meaning',
    'example',
    'example_vi',
    'từ đồng nghĩa',
    'cụm từ',
    'Loại từ',
  ];

  const sampleData = [
    {
      'Từ vựng': 'Obligation',
      'IPA-UK': '/ˌɒb.lɪˈɡeɪ.ʃən/',
      'IPA-US': '/ˌɑː.bləˈɡeɪ.ʃən/',
      'Meaning': 'Nghĩa vụ, bổn phận, trách nhiệm bắt buộc',
      example: 'The vendor has a legal obligation to deliver the goods on schedule.',
      example_vi: 'Bên bán có nghĩa vụ pháp lý phải giao hàng đúng tiến độ.',
      'từ đồng nghĩa': 'duty, responsibility, commitment, requirement',
      'cụm từ': 'fulfill an obligation, meet obligations, legal obligation',
      'Loại từ': 'noun',
    },
    {
      'Từ vựng': 'Implement',
      'IPA-UK': '/ˈɪm.plɪ.ment/',
      'IPK-US': '/ˈɪm.plə.ment/',
      'Meaning': 'Thi hành, thực hiện, triển khai (kế hoạch, chính sách)',
      example: 'The company plans to implement a new remote work policy next month.',
      example_vi: 'Công ty dự định triển khai chính sách làm việc từ xa mới vào tháng tới.',
      'từ đồng nghĩa': 'execute, apply, carry out, enforce',
      'cụm từ': 'implement a strategy, implement a project',
      'Loại từ': 'verb',
    },
    {
      'Từ vựng': 'Colleague',
      'IPA-UK': '/ˈkɒl.iːɡ/',
      'IPK-US': '/ˈkɑː.liːɡ/',
      'Meaning': 'Đồng nghiệp cùng cơ quan hoặc ngành nghề',
      example: 'She received warm congratulations from her colleagues on her promotion.',
      example_vi: 'Cô ấy đã nhận được những lời chúc mừng ấm áp từ đồng nghiệp khi được thăng chức.',
      'từ đồng nghĩa': 'coworker, associate, teammate',
      'cụm từ': 'trusted colleague, work colleagues',
      'Loại từ': 'noun',
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData, { header: headers });

  // Set column widths for better visual readability
  worksheet['!cols'] = [
    { wch: 18 }, // Từ vựng
    { wch: 16 }, // IPA-UK
    { wch: 16 }, // IPK-US
    { wch: 35 }, // Meaning
    { wch: 45 }, // example
    { wch: 45 }, // example_vi
    { wch: 30 }, // từ đồng nghĩa
    { wch: 35 }, // cụm từ
    { wch: 12 }, // Loại từ
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'VocabTemplate');

  XLSX.writeFile(workbook, 'EasyTOEIC_Mau_Import_Tu_Vung.xlsx');
}
