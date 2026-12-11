import { addDays } from '../dates/dateUtils';
import { rupeesToPaise } from '../calculations/coreMath';
import type { ExpenseCategory, ReminderType, TaskCategory } from '../../types/lifeos';

export type QuickActionKind = 'task' | 'expense' | 'income' | 'reminder' | 'reflection';

export interface ParsedQuickAction {
  kind: QuickActionKind;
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
  if (lower.includes('day after tomorrow') || text.includes('நாளை மறுநாள்')) {
    return addDays(todayStr, 2);
  }
  if (lower.includes('tomorrow') || text.includes('நாளை')) {
    return addDays(todayStr, 1);
  }
  if (lower.includes('yesterday') || text.includes('நேற்று')) {
    return addDays(todayStr, -1);
  }
  return todayStr;
}

function resolveTimeFromText(text: string): string | undefined {
  // Match "6:30 am", "5 pm", "17:00", "7.30 am"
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
  const m24 = text.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (m24) {
    return `${String(Number.parseInt(m24[1], 10)).padStart(2, '0')}:${m24[2]}`;
  }
  const lower = text.toLowerCase();
  if (lower.includes('morning') || text.includes('காலை')) return '07:00';
  if (lower.includes('afternoon') || text.includes('மதியம்')) return '13:00';
  if (lower.includes('evening') || text.includes('மாலை')) return '18:00';
  if (lower.includes('night') || text.includes('இரவு')) return '21:00';
  return undefined;
}

function inferExpenseCategory(text: string): ExpenseCategory {
  const l = text.toLowerCase();
  if (/medicine|doctor|pharmacy|hospital|tablet|மருந்து|மருத்துவ/.test(l)) return 'medical';
  if (/electric|power|water bill|gas|recharge|internet|bill|மின்கட்டணம்|கட்டணம்/.test(l)) return 'bills';
  if (/bus|auto|petrol|fuel|train|cab|travel|ticket|பயணம்|பெட்ரோல்/.test(l)) return 'transport';
  if (/vegetable|fruit|grocer|milk|rice|food|lunch|dinner|breakfast|coffee|tea|காய்கறி|மளிகை|உணவு|பால்/.test(l)) return 'food';
  if (/shop|clothes|dress|shirt|shoe|கடை/.test(l)) return 'shopping';
  if (/school|college|book|fee|tuition|கல்வி/.test(l)) return 'education';
  if (/house|rent|repair|plumber|வீடு/.test(l)) return 'household';
  return 'other';
}

function inferTaskCategory(text: string): TaskCategory {
  const l = text.toLowerCase();
  if (/walk|exercise|yoga|stretch|gym|நடைப்பயிற்சி|உடற்பயிற்சி/.test(l)) return 'fitness';
  if (/bill|pay|bank|money|tax|rent|கட்டணம்|வங்கி/.test(l)) return 'finance';
  if (/doctor|medicine|tablet|health|water|மருந்து|தண்ணீர்/.test(l)) return 'health';
  if (/family|call|son|daughter|wife|home|குடும்ப|வீட்டு/.test(l)) return 'family';
  if (/shop|buy|grocer|clean|market|கடை|மளிகை/.test(l)) return 'household';
  if (/read|study|learn|news|படி|வாசி/.test(l)) return 'learning';
  if (/work|office|meeting|வேலை/.test(l)) return 'work';
  return 'personal';
}

function inferReminderType(text: string): ReminderType {
  const l = text.toLowerCase();
  if (/medicine|tablet|pill|doctor|மருந்து/.test(l)) return 'medicine';
  if (/water|drink|தண்ணீர்/.test(l)) return 'water';
  if (/bill|pay|expense|மின்கட்டணம்|செலவு/.test(l)) return 'expense';
  if (/meal|breakfast|lunch|dinner|உணவு/.test(l)) return 'meal';
  if (/reflect|journal|சிந்தனை/.test(l)) return 'reflection';
  return 'task';
}

/**
 * Deterministic instant local parser for simple everyday English & Tamil requests.
 * Returns null if the user is asking an analytical/advice question that genuinely needs the AI Coach.
 */
export function parseSimpleUserRequest(input: string, todayStr: string): ParsedQuickAction | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > 300) return null;

  const lower = trimmed.toLowerCase();

  // Do NOT intercept advice/summary/analysis questions — route those to the AI Coach
  if (
    /^(how|what|why|suggest|recommend|summarize|summary|analyze|review|help me plan|give me|tips|advice|எப்படி|என்ன|ஆலோசனை|சுருக்கம்|பரிந்துரை)/.test(lower) ||
    trimmed.endsWith('?')
  ) {
    return null;
  }

  const date = resolveDateFromText(trimmed, todayStr);
  const time = resolveTimeFromText(trimmed);

  // 1. Income / Expense detection (must include a clear numeric rupee amount + spending/earning cue)
  const moneyMatch = trimmed.match(/(?:₹|rs\.?|inr)?\s*(\d+(?:,\d{2,3})*(?:\.\d{1,2})?)\s*(?:rupees?|rs\.?|inr|₹|ரூபாய்)?/i);
  const hasSpendCue = /\b(spent|spend|paid|bought|expense|cost)\b|செலவு|வாங்கினேன்|கொடுத்தேன்/.test(lower);
  const hasIncomeCue = /\b(received|earned|salary|pension|income|got paid)\b|வருமானம்|சம்பளம்|ஓய்வூதியம்|வந்தது/.test(lower);

  if (moneyMatch && (hasSpendCue || hasIncomeCue)) {
    const cleanNum = moneyMatch[1].replace(/,/g, '');
    const paise = rupeesToPaise(cleanNum);
    if (paise > 0) {
      const cleanedTitle = trimmed
        .replace(/(?:today|yesterday|tomorrow|i\s+spent|spent|i\s+paid|paid|i\s+received|received|i\s+earned|earned|rupees?|rs\.?|inr|₹)/gi, '')
        .replace(moneyMatch[1], '')
        .replace(/\s+/g, ' ')
        .replace(/^[\s.,:-]+|[\s.,:-]+$/g, '')
        .replace(/^(?:on|for|at|to|from)\s+/i, '')
        .trim();

      const isIncome = hasIncomeCue && !hasSpendCue;
      const formattedTitle =
        cleanedTitle.length >= 2
          ? cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1)
          : isIncome
            ? 'Income received'
            : 'Daily expense';

      return {
        kind: isIncome ? 'income' : 'expense',
        title: formattedTitle,
        date,
        amountPaise: paise,
        expenseCategory: isIncome ? 'salary' : inferExpenseCategory(trimmed),
        confidence: 'high',
        handledLocally: true,
      };
    }
  }

  // 2. Reminder detection
  if (/\b(remind me|reminder|alert me)\b|நினைவூட்டு|நினைவூட்டல்/.test(lower)) {
    const cleanedTitle = trimmed
      .replace(/\b(please\s+)?(remind me to|remind me|set a reminder to|set reminder|tomorrow|today|at\s+\d{1,2}(?:[:.]\d{2})?\s*(?:am|pm)?)\b/gi, '')
      .replace(/நினைவூட்டுங்கள்|நினைவூட்டு|நாளைக்கு|நாளை|இன்று/g, '')
      .replace(/\s+/g, ' ')
      .replace(/^[\s.,:-]+|[\s.,:-]+$/g, '');

    if (cleanedTitle.length >= 2) {
      return {
        kind: 'reminder',
        title: cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1),
        date,
        time: time || '09:00',
        reminderType: inferReminderType(trimmed),
        confidence: 'high',
        handledLocally: true,
      };
    }
  }

  // 3. Mistake / Reflection detection
  if (/\b(made a mistake|mistake today|forgot|lesson learned|grateful for|reflection)\b|தவறு|மறந்துவிட்டேன்|கற்றுக்கொண்டேன்/.test(lower)) {
    return {
      kind: 'reflection',
      title: trimmed,
      date,
      note: trimmed,
      confidence: 'high',
      handledLocally: true,
    };
  }

  // 4. Completed task / unplanned achievement detection
  if (/\b(i completed|completed my|finished my|i finished|done with)\b|முடித்துவிட்டேன்|முடித்தேன்/.test(lower)) {
    const cleanedTitle = trimmed
      .replace(/\b(today|i completed|completed my|completed|i finished|finished my|finished|done with)\b/gi, '')
      .replace(/இன்று|நான்|முடித்துவிட்டேன்|முடித்தேன்/g, '')
      .replace(/\s+/g, ' ')
      .replace(/^[\s.,:-]+|[\s.,:-]+$/g, '');

    if (cleanedTitle.length >= 2) {
      return {
        kind: 'task',
        title: cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1),
        date,
        taskCategory: inferTaskCategory(trimmed),
        completed: true,
        confidence: 'high',
        handledLocally: true,
      };
    }
  }

  // 5. Simple planned task detection ("Tomorrow morning I need to go walking", "Need to pay bill")
  if (
    /\b(need to|have to|plan to|want to|must|schedule|add task|go walking|pay the|call)\b|போகணும்|செய்யணும்|கட்டணும்|பணி/.test(lower)
  ) {
    const cleanedTitle = trimmed
      .replace(/\b(tomorrow|today|morning|afternoon|evening|night|i need to|need to|i have to|have to|i want to|want to|i must|must|add task|schedule)\b/gi, '')
      .replace(/நாளைக்கு|நாளை|இன்று|காலை|மதியம்|மாலை|இரவு/g, '')
      .replace(/\s+/g, ' ')
      .replace(/^[\s.,:-]+|[\s.,:-]+$/g, '');

    if (cleanedTitle.length >= 2) {
      return {
        kind: 'task',
        title: cleanedTitle.charAt(0).toUpperCase() + cleanedTitle.slice(1),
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
