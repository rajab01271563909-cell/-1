export type SongMood =
  | 'sad'
  | 'romantic'
  | 'shaabi'
  | 'mahraganat'
  | 'rap'
  | 'tarab'
  | 'calm'
  | 'energetic'
  | 'general';

export interface SongEntry {
  id: string;
  url: string;
  title: string;
  artist: string;
  moods: SongMood[];
  keywords: string[];
}

export const APP_SONGS: SongEntry[] = [
  {
    id: 'hend_fi_wahdati',
    url: '/assets/aistudio/______________._____________256k__68bc5161.mp3',
    title: 'في وحدتي',
    artist: 'هند السامعي',
    moods: ['sad', 'calm', 'tarab'],
    keywords: [
      'في وحدتي',
      'وحدتي',
      'هند السامعي',
      'هند',
      'حزين',
      'حزينه',
      'هادي',
      'هاديه',
      'وحده',
      'طرب',
    ],
  },
  {
    id: 'amin_ah_saheh',
    url: '/assets/aistudio/__________________________________________-___________-______________________ae4e8aa7.m4a',
    title: 'آه صحيح حبيت ورسمت طريقي والحب كتبلي جروح',
    artist: 'أمين خطاب',
    moods: ['sad', 'shaabi'],
    keywords: [
      'اه صحيح حبيت',
      'حبيت ورسمت طريقي',
      'الحب كتبلي جروح',
      'امين خطاب',
      'أمين خطاب',
      'حزين',
      'حزينه',
      'جروح',
      'شعبي',
      'مهرجان حزين',
    ],
  },
  {
    id: 'amin_donia_elnefak',
    url: '/assets/aistudio/_________________________________________-__________________Official_Video_256k__5694e679.mp3',
    title: 'دنيا النفاق (يا قلبي انساها)',
    artist: 'أمين خطاب',
    moods: ['sad', 'shaabi'],
    keywords: [
      'دنيا النفاق',
      'يا قلبي انساها',
      'قلبي انساها',
      'امين خطاب',
      'أمين خطاب',
      'حزين',
      'حزينه',
      'نفاق',
      'خيانه',
      'شعبي',
    ],
  },
  {
    id: 'tarek_khal2_dai3a',
    url: '/assets/aistudio/___________-__________________________________________Tarek_El_Sheikh_-Khal2_Dai3a_Lyrics_Video_2025_256k__3daa62a5.mp3',
    title: 'خلق ضايعة (أصلها متهونش إلا ع الغلبان)',
    artist: 'طارق الشيخ',
    moods: ['sad', 'shaabi', 'tarab'],
    keywords: [
      'خلق ضايعه',
      'خلق ضايعة',
      'اصلها متهونش',
      'ع الغلبان',
      'طارق الشيخ',
      'حزين',
      'حزينه',
      'شعبي',
      'موال',
    ],
  },
  {
    id: 'tammenini',
    url: '/assets/aistudio/______________________128k__84e934d7.m4a',
    title: 'طب طمنيني لو حتى برنة',
    artist: 'أغنية رومانسية',
    moods: ['romantic', 'calm', 'sad'],
    keywords: [
      'طب طمنيني',
      'طمنيني',
      'لو حتى برنه',
      'رومانسي',
      'رومانسيه',
      'حب',
      'هادي',
      'هاديه',
      'شوق',
    ],
  },
  {
    id: 'george_tabeeb_garrah',
    url: '/assets/aistudio/_______________________________128k__4a593ffb.m4a',
    title: 'طبيب جراح',
    artist: 'جورج وسوف',
    moods: ['sad', 'tarab', 'romantic'],
    keywords: [
      'طبيب جراح',
      'جورج وسوف',
      'ابو وديع',
      'طرب',
      'قديمه',
      'كلاسيك',
      'حزين',
      'حزينه',
      'جراح',
    ],
  },
  {
    id: 'sasa_entedab',
    url: '/assets/aistudio/__________________-__________________ESSAM_SASA_-_Official_Music_Video_2025__b86bb453.m4a',
    title: 'انتداب مش خلاص',
    artist: 'عصام صاصا الكروان',
    moods: ['mahraganat', 'shaabi', 'energetic'],
    keywords: [
      'انتداب مش خلاص',
      'انتداب',
      'عصام صاصا',
      'صاصا',
      'الكروان',
      'مهرجان',
      'مهرجانات',
      'شعبي',
      'حماس',
      'فرح',
      'رقص',
    ],
  },
  {
    id: 'kabonga_fakrona',
    url: '/assets/aistudio/_____________________________________________________________________________21d971f7.m4a',
    title: 'فكرونا تايهين وإحنا عاملين عمي (كنت حاجة زمان)',
    artist: 'إسلام كابونجا',
    moods: ['mahraganat', 'shaabi', 'energetic'],
    keywords: [
      'فكرونا تايهين',
      'عاملين عمي',
      'كنت حاجه زمان',
      'بقيت حاجه',
      'اسلام كابونجا',
      'كابونجا',
      'مهرجان',
      'مهرجانات',
      'شعبي',
      'حماس',
      'تحدي',
    ],
  },
  {
    id: 'audio_clip_general',
    url: '/assets/aistudio/audio_from_video_f73d3e7f.mp3',
    title: 'مقطوعة موسيقية',
    artist: 'موسيقى',
    moods: ['general', 'calm'],
    keywords: ['موسيقى', 'اغنيه', 'متنوع'],
  },
  {
    id: 'farid_be_amaret_meen',
    url: '/assets/aistudio/Farid_-_Be_Amaret_Meen__Official_Lyric_Video__________-______________________a35952b5.m4a',
    title: 'بأمارة مين (لو جاي في رجوع)',
    artist: 'فريد',
    moods: ['romantic', 'calm', 'sad'],
    keywords: [
      'باماره مين',
      'بأمارة مين',
      'لو جاي في رجوع',
      'لو جاي',
      'فريد',
      'رومانسي',
      'رومانسيه',
      'هادي',
      'هاديه',
      'حب',
      'فراق',
    ],
  },
  {
    id: 'ramy_el_hob_eibna',
    url: '/assets/aistudio/Ramy_Sabry_-_El_Hob_Eibna_____________-________________________________M4A_1_6ee54b37.m4a',
    title: 'الحب عيبنا',
    artist: 'رامي صبري',
    moods: ['sad', 'romantic', 'calm'],
    keywords: [
      'الحب عيبنا',
      'رامي صبري',
      'وتقابل حبيب',
      'حزين',
      'حزينه',
      'رومانسي',
      'رومانسيه',
      'حب',
      'هادي',
      'هاديه',
    ],
  },
  {
    id: 'donia_elshamateen',
    url: '/assets/aistudio/_____________________________-_____________2026_-______________________Offic_5945eb2a.m4a',
    title: 'الشماتين مستنين على نار',
    artist: 'دنيا الألفي',
    moods: ['shaabi', 'energetic', 'mahraganat'],
    keywords: [
      'الشماتين',
      'مستنين على نار',
      'دنيا الالفي',
      'دنيا الألفي',
      'شعبي',
      'حماس',
      'فرح',
      'بنت',
      'بنات',
    ],
  },
  {
    id: 'wegz_elbakht',
    url: '/assets/aistudio/Wegz_-_ElBakht________-________Audio__prod._Rahal_256k__6b4a65f2.mp3',
    title: 'البخت',
    artist: 'ويجز',
    moods: ['sad', 'rap', 'romantic'],
    keywords: [
      'البخت',
      'ويجز',
      'راب',
      'تراب',
      'حزين',
      'حزينه',
      'رومانسي',
      'wegz',
      'elbakht',
    ],
  },
];

export function normalizeArabicText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function resolveSongForRequest(
  songId?: string,
  mood?: string,
  query?: string,
): SongEntry {
  if (songId) {
    const exact = APP_SONGS.find((s) => s.id === songId);
    if (exact) return exact;
  }

  const normQuery = normalizeArabicText(`${query || ''} ${mood || ''}`);
  if (normQuery) {
    // 1. Direct artist / title match first
    let bestScore = 0;
    let bestMatches: SongEntry[] = [];

    for (const song of APP_SONGS) {
      let score = 0;
      const normTitle = normalizeArabicText(song.title);
      const normArtist = normalizeArabicText(song.artist);
      if (normTitle && normQuery.includes(normTitle)) score += 10;
      if (normArtist && normQuery.includes(normArtist)) score += 8;

      for (const kw of song.keywords) {
        const nkw = normalizeArabicText(kw);
        if (nkw && normQuery.includes(nkw)) {
          score += nkw.includes(' ') ? 5 : 2;
        }
      }

      if (score > bestScore) {
        bestScore = score;
        bestMatches = [song];
      } else if (score > 0 && score === bestScore) {
        bestMatches.push(song);
      }
    }

    if (bestScore > 0 && bestMatches.length > 0) {
      return pickRandom(bestMatches);
    }

    // 2. Mood-based match
    const moodMap: Array<{ rx: RegExp; mood: SongMood }> = [
      { rx: /(حزين|حزن|زعل|فراق|جرح|دموع|كئيب|تعبان|sad)/i, mood: 'sad' },
      { rx: /(رومانسي|حب|غرام|عشق|شوق|حبيبي|romantic|love)/i, mood: 'romantic' },
      { rx: /(مهرجان|شعبي|فرفش|حماس|رقص|سعيد|فرح|مبسوط|طربقه|energetic)/i, mood: 'mahraganat' },
      { rx: /(راب|تراب|rap|hiphop)/i, mood: 'rap' },
      { rx: /(طرب|قديم|كلاسيك|اصاله|سلطنه)/i, mood: 'tarab' },
      { rx: /(هادي|هاديه|رايق|نوم|استرخاء|calm|chill)/i, mood: 'calm' },
    ];

    for (const entry of moodMap) {
      if (entry.rx.test(normQuery)) {
        const moodSongs = APP_SONGS.filter((s) => s.moods.includes(entry.mood));
        if (moodSongs.length > 0) {
          return pickRandom(moodSongs);
        }
      }
    }
  }

  return pickRandom(APP_SONGS);
}

export function matchSongRequestFromTranscript(
  rawText: string,
): SongEntry | null {
  const norm = normalizeArabicText(rawText);
  if (!norm || norm.length < 3) return null;

  // Ignore informational/non-playback questions or negations
  if (
    /(^|\s)(مش عاوز|مش عايز|مش محتاج|بلاش|لا تشغل|لا اشغل|متشغلش|ما تشغلش|مش هشغل|وقف|اقفل|بدون اغاني|بدون اغنيه|من غير اغاني|stop|dont play|don't play|كلمات اغنية|كلمات اغنيه|مين غنى|مين غني|ما هي اغنية|ايه هي اغنيه)(\s|$)/i.test(
      norm,
    )
  ) {
    return null;
  }

  // Ignore requests asking the AI itself to sing in its own voice rather than playing an MP3 track
  if (
    /(بصوتك|انت غني|انتي غني|تغني|بتغني|غني انت|غنيلي انت|صوتك في الغنا|sing for me|sing with your voice)/i.test(
      norm,
    ) &&
    !/(شغل|شغلي|شغللي|حط|هات|افتح|play)/i.test(norm)
  ) {
    return null;
  }

  // Specific song/artist mention with action or strong title
  const hasSpecificTitleOrArtist = APP_SONGS.some((song) => {
    const nTitle = normalizeArabicText(song.title);
    const nArtist = normalizeArabicText(song.artist);
    return (
      (nTitle.length >= 4 && norm.includes(nTitle)) ||
      (nArtist.length >= 4 && norm.includes(nArtist)) ||
      /\b(البخت|طبيب جراح|الحب عيبنا|باماره مين|دنيا النفاق|خلق ضايعه|انتداب مش خلاص|فكرونا تايهين|الشماتين|في وحدتي|طب طمنيني|ويجز|جورج وسوف|رامي صبري|عصام صاصا|امين خطاب|طارق الشيخ|اسلام كابونجا|دنيا الالفي|هند السامعي)\b/i.test(
        norm,
      )
    );
  });

  const hasExplicitPlayVerb =
    /(شغل|شغلي|شغللي|سمعني|سمعيني|سمعنا|حط|حطلي|هات|هاتلي|اختار|اختر|افتح|عاوز اسمع|عايز اسمع|ابغى اسمع|ممكن تشغل|play|put on)/i.test(
      norm,
    );
  const hasDesireVerb =
    /(عاوز|عايز|ابغى|ابي|نفسي في|ممكن|اسمع)/i.test(norm);
  const hasSongNoun =
    /(اغنيه|اغاني|اغنية|موسيقي|موسيقى|مزيكا|مهرجان|طرب|تراك|song|songs|music|track)/i.test(
      norm,
    );

  if (
    (hasExplicitPlayVerb && (hasSongNoun || hasSpecificTitleOrArtist)) ||
    (hasDesireVerb && (hasSongNoun || hasSpecificTitleOrArtist)) ||
    (hasSongNoun &&
      /(حزين|حزينه|رومانسي|رومانسيه|شعبي|هاديه|هادي|مهرجان|راب|طرب|فرح|حب|تانية|تانيه|حلوه|جديده|جميع|كل|براحه|براحتك|اي)/i.test(
        norm,
      )) ||
    (hasSongNoun && norm.split(' ').length <= 4) ||
    (hasSpecificTitleOrArtist && norm.split(' ').length <= 5)
  ) {
    return resolveSongForRequest(undefined, undefined, norm);
  }

  return null;
}
