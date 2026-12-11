import { addDays } from '../dates/dateUtils';
import { rupeesToPaise } from '../calculations/coreMath';
import type { AIActionType, ExpenseCategory, ReminderType, TaskCategory } from '../../types/lifeos';

export type QuickActionKind =
  | 'task'
  | 'expense'
  | 'income'
  | 'reminder'
  | 'reflection'
  | 'diary'
  | 'goal';

export interface ParsedQuickAction {
  kind: QuickActionKind;
  actionType: AIActionType;
  title: string;
  date: string;
  time?: string;
  amountPaise?: number;
  expenseCategory?: ExpenseCategory;
  taskCategory?: TaskCategory;
  reminderType?: ReminderType;
  completed?: boolean;
  note?: string;
  confidence: 'high' | 'medium';
  handledLocally: boolean;
}

function resolveDateFromText(text: string, todayStr: string): string {
  const lower = text.toLowerCase();
  if (
    lower.includes('day after tomorrow') ||
    text.includes('நாளை மறுநாள்') ||
    /\bnalai\s*marunal\b/.test(lower)
  ) {
    return addDays(todayStr, 2);
  }
  if (
    lower.includes('tomorrow') ||
    text.includes('நாளை') ||
    /\b(nalai|nalaikku|naalai|naalaikku)\b/.test(lower)
  ) {
    return addDays(todayStr, 1);
  }
  if (
    lower.includes('yesterday') ||
    text.includes('நேற்று') ||
    /\b(netru|nethu)\b/.test(lower)
  ) {
    return addDays(todayStr, -1);
  }
  return todayStr;
}

function resolveTimeFromText(text: string): string | undefined {
  // 1. Standard English 12-hour: "6:30 am", "5 pm", "7.30 am"
  const m = text.match(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)\b/i);
  if (m) {
    let hr = Number.parseInt(m[1], 10);
    const min = m[2] ? Number.parseInt(m[2], 10) : 0;
    const ampm = m[3].toLowerCase();
    if (ampm === 'pm' && hr < 12) hr += 12;
    if (ampm === 'am' && hr === 12) hr = 0;
    if (hr >= 0 && hr <= 23 && min >= 0 && min <= 59) {
      return `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    }
  }

  // 2. Standard 24-hour: "17:00", "06:30"
  const m24 = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (m24) {
    return `${String(Number.parseInt(m24[1], 10)).padStart(2, '0')}:${m24[2]}`;
  }

  // 3. Tamil & Tanglish clock hour: "காலை 6 மணிக்கு", "மாலை 5 மணி", "kaalai 6 mani"
  const tamilClock = text.match(/(\d{1,2})(?:[:.](\d{2}))?\s*(?:மணிக்கு|மணி|manikku|mani)/i);
  if (tamilClock) {
    let hr = Number.parseInt(tamilClock[1], 10);
    const min = tamilClock[2] ? Number.parseInt(tamilClock[2], 10) : 0;
    const lower = text.toLowerCase();
    const isAfternoonEveningNight =
      /மதியம்|மாலை|இரவு/.test(text) || /\b(afternoon|evening|night|maalai|iravu|madhiyam)\b/.test(lower);
    if (isAfternoonEveningNight && hr >= 1 && hr < 12) {
      hr += 12;
    }
    if (hr >= 0 && hr <= 23 && min >= 0 && min <= 59) {
      return `${String(hr).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
    }
  }

  // 4. Time-of-day defaults (English, Tamil, Tanglish)
  const lower = text.toLowerCase();
  if (lower.includes('morning') || text.includes('காலை') || /\b(kaalai|kalai)\b/.test(lower)) return '07:00';
  if (lower.includes('afternoon') || text.includes('மதியம்') || /\b(madhiyam|mathiyam)\b/.test(lower)) return '13:00';
  if (lower.includes('evening') || text.includes('மாலை') || /\b(maalai|malai)\b/.test(lower)) return '18:00';
  if (lower.includes('night') || text.includes('இரவு') || /\b(iravu)\b/.test(lower)) return '21:00';
  return undefined;
}

function inferExpenseCategory(text: string): ExpenseCategory {
  const l = text.toLowerCase();
  if (/medicine|doctor|pharmacy|hospital|tablet|மருந்து|மருத்துவ|marundhu/.test(l)) return 'medical';
  if (/electric|power|current|water bill|gas|recharge|internet|bill|மின்கட்டணம்|கரண்ட்|கட்டணம்/.test(l)) return 'bills';
  if (/bus|auto|petrol|fuel|train|cab|travel|ticket|பயணம்|பெட்ரோல்/.test(l)) return 'transport';
  if (/vegetable|fruit|grocer|milk|rice|food|lunch|dinner|breakfast|coffee|tea|காய்கறி|மளிகை|உணவு|பால்|maligai|kaikari/.test(l)) return 'food';
  if (/shop|clothes|dress|shirt|shoe|கடை/.test(l)) return 'shopping';
  if (/school|college|book|fee|tuition|கல்வி/.test(l)) return 'education';
  if (/house|rent|repair|plumber|வீடு/.test(l)) return 'household';
  return 'other';
}

function inferTaskCategory(text: string): TaskCategory {
  const l = text.toLowerCase();
  if (/walk|exercise|yoga|stretch|gym|நடைப்பயிற்சி|வாக்கிங்|உடற்பயிற்சி/.test(l)) return 'fitness';
  if (/bill|pay|bank|money|tax|rent|கட்டணம்|வங்கி|கரண்ட்/.test(l)) return 'finance';
  if (/doctor|medicine|tablet|health|water|மருந்து|தண்ணீர்/.test(l)) return 'health';
  if (/family|call|son|daughter|wife|home|குடும்ப|வீட்டு/.test(l)) return 'family';
  if (/shop|buy|grocer|clean|market|கடை|மளிகை/.test(l)) return 'household';
  if (/read|study|learn|news|படி|வாசி/.test(l)) return 'learning';
  if (/work|office|meeting|வேலை/.test(l)) return 'work';
  return 'personal';
}

function inferReminderType(text: string): ReminderType {
  const l = text.toLowerCase();
  if (/medicine|tablet|pill|doctor|மருந்து|marundhu/.test(l)) return 'medicine';
  if (/water|drink|தண்ணீர்|thanni/.test(l)) return 'water';
  if (/bill|pay|expense|current|மின்கட்டணம்|கரண்ட்|செலவு/.test(l)) return 'expense';
  if (/meal|breakfast|lunch|dinner|உணவு/.test(l)) return 'meal';
  if (/reflect|journal|சிந்தனை/.test(l)) return 'reflection';
  return 'task';
}

function capitalizeLeading(s: string): string {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Deterministic instant local parser for simple everyday English, Tamil, and Tanglish requests.
 * Returns null if the user is asking an analytical/advice/rescheduling question that needs the server AI Assistant.
 */
export function parseSimpleUserRequest(input: string, todayStr: string): ParsedQuickAction | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 320) return null;

  const lower = trimmed.toLowerCase();

  // Do NOT intercept analytical questions, summaries, or multi-sentence rescheduling instructions — route to server AI
  if (
    /^(how|what|why|suggest|recommend|summarize|summary|analyze|review|help me plan|give me|tips|advice|எப்படி|என்ன|ஆலோசனை|சுருக்கம்|பரிந்துரை|இந்த வாரம்)/.test(lower) ||
    /எவ்வளவு|என்ன செய்யலாம்|நாளைக்கு மாற்று|மாற்று|reschedule|move unfinished/.test(lower) ||
    trimmed.endsWith('?')
  ) {
    return null;
  }

  const date = resolveDateFromText(trimmed, todayStr);
  const time = resolveTimeFromText(trimmed);

  // 1. Diary Draft detection (English, Tamil, Tanglish)
  if (
    /^(?:write in (?:my )?diary|add (?:to )?(?:my )?diary|diary note|diary entry|diary)\s*[:,-]?/i.test(trimmed) ||
    /^(?:டயரி(?:யில்)?|நாட்குறிப்பு(?:ல்)?)\s*(?:எழுது|சேர்)?\s*[:,-]?/.test(trimmed) ||
    /\bdiary\s+(?:la|lo)\s+(?:ezhuthu|eluthu|write)\b/i.test(lower)
  ) {
    const cleanedBody = trimmed
      .replace(/^(?:write in (?:my )?diary|add (?:to )?(?:my )?diary|diary note|diary entry|diary)\s*[:,-]?\s*/i, '')
      .replace(/^(?:டயரி(?:யில்)?|நாட்குறிப்பு(?:ல்)?)\s*(?:எழுது|சேர்)?\s*[:,-]?\s*/, '')
      .replace(/\bdiary\s+(?:la|lo)\s+(?:ezhuthu|eluthu|write)\s*[:,-]?\s*/i, '')
      .trim();

    if (cleanedBody.length >= 2) {
      return {
        kind: 'diary',
        actionType: 'CREATE_DIARY_DRAFT',
        title: capitalizeLeading(cleanedBody),
        date,
        note: cleanedBody,
        confidence: 'high',
        handledLocally: true,
      };
    }
  }

  // 2. Goal creation detection (English, Tamil, Tanglish)
  if (
    /^(?:new goal|add goal|my goal(?: is)?|set goal|goal)\s*[:,-]?/i.test(trimmed) ||
    /^(?:புதிய இலக்கு|என் இலக்கு|இலக்கு)\s*[:,-]?/.test(trimmed)
  ) {
    const cleanedGoal = trimmed
      .replace(/^(?:new goal|add goal|my goal(?: is)?(?: to)?|set goal|goal)\s*[:,-]?\s*/i, '')
      .replace(/^(?:புதிய இலக்கு|என் இலக்கு|இலக்கு)\s*[:,-]?\s*/, '')
      .trim();

    if (cleanedGoal.length >= 2) {
      return {
        kind: 'goal',
        actionType: 'CREATE_GOAL',
        title: capitalizeLeading(cleanedGoal),
        date,
        taskCategory: inferTaskCategory(trimmed),
        confidence: 'high',
        handledLocally: true,
      };
    }
  }

  // 3. Income / Expense detection (English, Tamil, Tanglish)
  const moneyMatch = trimmed.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:,\d{2,3})*(?:\.\d{1,2})?)\s*(?:rupees?|rs\.?|inr|₹|ரூபாய்|ரூ)?/i);
  const hasSpendCue =
    /\b(spent|spend|paid|bought|expense|cost|selavu|vaanginen|kuduthen)\b|செலவு|வாங்கினேன்|கொடுத்தேன்|கட்டினேன்/.test(lower);
  const hasIncomeCue =
    /\b(received|earned|salary|pension|income|got paid|sambalam|varumanam|vandhuchu)\b|வருமானம்|சம்பளம்|ஓய்வூதியம்|வந்தது/.test(lower);

  if (moneyMatch && (hasSpendCue || hasIncomeCue)) {
    const cleanNum = moneyMatch[1].replace(/,/g, '');
    const paise = rupeesToPaise(cleanNum);
    if (paise > 0) {
      const cleanedTitle = trimmed
        .replace(/(?:today|yesterday|tomorrow|iniki|innaiku|inniki|i\s+spent|spent|i\s+paid|paid|i\s+received|received|i\s+earned|earned|rupees?|rs\.?|inr|₹|selavu|expense|income)/gi, '')
        .replace(/இன்னைக்கு|இன்று|நேற்று|நாளை|ரூபாய்|செலவு|வாங்கினேன்|கொடுத்தேன்|வருமானம்|வந்தது/g, '')
        .replace(moneyMatch[1], '')
        .replace(/\s+/g, ' ')
        .replace(/^[\s.,:-]+|[\s.,:-]+$/g, '')
        .replace(/^(?:on|for|at|to|from)\s+/i, '')
        .trim();

      const isIncome = hasIncomeCue && !hasSpendCue;
      const formattedTitle =
        cleanedTitle.length >= 2
          ? capitalizeLeading(cleanedTitle)
          : isIncome
            ? 'Income received'
            : 'Daily expense';

      return {
        kind: isIncome ? 'income' : 'expense',
        actionType: isIncome ? 'ADD_INCOME' : 'ADD_EXPENSE',
        title: formattedTitle,
        date,
        amountPaise: paise,
        expenseCategory: isIncome ? 'salary' : inferExpenseCategory(trimmed),
        confidence: 'high',
        handledLocally: true,
      };
    }
  }

  // 4. Reminder detection (English, Tamil, Tanglish)
  if (/\b(remind me|reminder|alert me)\b|நினைவூட்டு|நினைவூட்டல்|ரிமைண்டர்/.test(lower)) {
    const cleanedTitle = trimmed
      .replace(/\b(please\s+)?(remind me to|remind me|set a reminder to|set reminder|reminder vai|reminder|tomorrow|today|nalai|nalaikku|morning|evening|afternoon|night|at\s+\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?)\b/gi, '')
      .replace(/நினைவூட்டுங்கள்|நினைவூட்டு|ரிமைண்டர்\s*வை|ரிமைண்டர்|நாளைக்கு|நாளை|இன்னைக்கு|இன்று|காலை|மதியம்|மாலை|இரவு/g, '')
      .replace(/\d{1,2}(?:[:.]\d{2})?\s*(?:மணிக்கு|மணி|manikku|mani)/gi, '')
      .replace(/\s+/g, ' ')
      .replace(/^[\s.,:-]+|[\s.,:-]+$/g, '');

    if (cleanedTitle.length >= 2) {
      return {
        kind: 'reminder',
        actionType: 'CREATE_REMINDER',
        title: capitalizeLeading(cleanedTitle),
        date,
        time: time || '09:00',
        reminderType: inferReminderType(trimmed),
        confidence: 'high',
        handledLocally: true,
      };
    }
  }

  // 5. Mistake / Reflection detection
  if (/\b(made a mistake|mistake today|forgot|lesson learned|grateful for|reflection)\b|தவறு|மறந்துவிட்டேன்|கற்றுக்கொண்டேன்/.test(lower)) {
    return {
      kind: 'reflection',
      actionType: 'GENERAL_QUESTION',
      title: trimmed,
      date,
      note: trimmed,
      confidence: 'high',
      handledLocally: true,
    };
  }

  // 6. Completed task / unplanned achievement detection (English, Tamil, Tanglish)
  if (/\b(i completed|completed my|finished my|i finished|done with|mudichiten|mudichen)\b|முடித்துவிட்டேன்|முடித்தேன்/.test(lower)) {
    const cleanedTitle = trimmed
      .replace(/\b(today|iniki|innaiku|i completed|completed my|completed|i finished|finished my|finished|done with|mudichiten|mudichen)\b/gi, '')
      .replace(/இன்னைக்கு|இன்று|நான்|முடித்துவிட்டேன்|முடித்தேன்/g, '')
      .replace(/\s+/g, ' ')
      .replace(/^[\s.,:-]+|[\s.,:-]+$/g, '');

    if (cleanedTitle.length >= 2) {
      return {
        kind: 'task',
        actionType: 'COMPLETE_TASK',
        title: capitalizeLeading(cleanedTitle),
        date,
        taskCategory: inferTaskCategory(trimmed),
        completed: true,
        confidence: 'high',
        handledLocally: true,
      };
    }
  }

  // 7. Simple planned task detection (English, Tamil, Tanglish)
  if (
    /\b(need to|have to|plan to|want to|must|schedule|add task|go walking|pay the|call|poganum|seyyanum|kattanum|vaanganum)\b|போகணும்|செய்யணும்|கட்டணும்|வாங்கணும்|பணி/.test(lower)
  ) {
    const cleanedTitle = trimmed
      .replace(/\b(tomorrow|today|nalai|nalaikku|naalai|naalaikku|iniki|innaiku|morning|afternoon|evening|night|kaalai|maalai|i need to|need to|i have to|have to|i want to|want to|i must|must|add task|schedule|poganum|seyyanum|kattanum|vaanganum)\b/gi, '')
      .replace(/\b\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)\b/gi, '')
      .replace(/\d{1,2}(?:[:.]\d{2})?\s*(?:மணிக்கு|மணி|manikku|mani)/gi, '')
      .replace(/நாளைக்கு|நாளை|இன்னைக்கு|இன்று|காலை|மதியம்|மாலை|இரவு|போகணும்|செய்யணும்|கட்டணும்/g, '')
      .replace(/\s+/g, ' ')
      .replace(/^[\s.,:-]+|[\s.,:-]+$/g, '');

    if (cleanedTitle.length >= 2) {
      return {
        kind: 'task',
        actionType: 'CREATE_TASK',
        title: capitalizeLeading(cleanedTitle),
        date,
        time,
        taskCategory: inferTaskCategory(trimmed),
        completed: false,
        confidence: 'high',
        handledLocally: true,
      };
    }
  }

  return null;
}
