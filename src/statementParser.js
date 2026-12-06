import * as XLSX from 'xlsx';

const MONTH_MAP = {
  jan: 1, january: 1,
  feb: 2, february: 2,
  mar: 3, march: 3,
  apr: 4, april: 4,
  may: 5,
  jun: 6, june: 6,
  jul: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  oct: 10, october: 10,
  nov: 11, november: 11,
  dec: 12, december: 12
};

function pad2(n) {
  return String(n).padStart(2, '0');
}

export function parseFlexibleDate(raw) {
  if (raw === null || raw === undefined || raw === '') return null;

  if (raw instanceof Date && !isNaN(raw.getTime())) {
    return `${raw.getFullYear()}-${pad2(raw.getMonth() + 1)}-${pad2(raw.getDate())}`;
  }

  // Excel serial number (e.g. 45900)
  if (typeof raw === 'number' && raw > 25000 && raw < 70000) {
    const utcDays = Math.floor(raw - 25569);
    const dt = new Date(utcDays * 86400 * 1000);
    if (!isNaN(dt.getTime())) {
      return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
    }
  }

  let str = String(raw).trim().replace(/^["']+|["']+$/g, '');
  if (!str) return null;

  // Numeric string Excel serial check
  if (/^\d{5}(\.\d+)?$/.test(str)) {
    const serial = parseFloat(str);
    if (serial > 25000 && serial < 70000) {
      const utcDays = Math.floor(serial - 25569);
      const dt = new Date(utcDays * 86400 * 1000);
      return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
    }
  }

  // Strip trailing time like "15/10/2026 14:32:10" or "2026-10-15T10:20:00"
  const cleanDatePart = str.split(/[T\s]+/)[0];

  // 1. YYYY-MM-DD or YYYY/MM/DD
  let m = cleanDatePart.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    const yr = Number(m[1]);
    const mo = Number(m[2]);
    const dy = Number(m[3]);
    if (mo >= 1 && mo <= 12 && dy >= 1 && dy <= 31) {
      return `${yr}-${pad2(mo)}-${pad2(dy)}`;
    }
  }

  // 2. DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, DD/MM/YY (Indian bank standard)
  m = cleanDatePart.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (m) {
    let p1 = Number(m[1]);
    let p2 = Number(m[2]);
    let yr = Number(m[3]);
    if (yr < 100) yr += yr >= 70 ? 1900 : 2000;

    let dy = p1;
    let mo = p2;
    // If p2 > 12 and p1 <= 12, it is MM/DD/YYYY
    if (p2 > 12 && p1 <= 12) {
      mo = p1;
      dy = p2;
    }
    if (mo >= 1 && mo <= 12 && dy >= 1 && dy <= 31 && yr >= 1990 && yr <= 2100) {
      return `${yr}-${pad2(mo)}-${pad2(dy)}`;
    }
  }

  // 3. DD MMM YYYY or DD-MMM-YYYY or DD-MMM-YY (e.g. "05 Nov 2026", "12-Oct-26")
  m = str.match(/^(\d{1,2})[\s\-/,]+([A-Za-z]{3,9})[\s\-/,]+(\d{2,4})/);
  if (m) {
    const dy = Number(m[1]);
    const mo = MONTH_MAP[m[2].toLowerCase()];
    let yr = Number(m[3]);
    if (yr < 100) yr += yr >= 70 ? 1900 : 2000;
    if (mo && dy >= 1 && dy <= 31) {
      return `${yr}-${pad2(mo)}-${pad2(dy)}`;
    }
  }

  // 4. MMM DD, YYYY (e.g. "Nov 05, 2026")
  m = str.match(/^([A-Za-z]{3,9})[\s\-/]+(\d{1,2}),?[\s\-/]+(\d{2,4})/);
  if (m) {
    const mo = MONTH_MAP[m[1].toLowerCase()];
    const dy = Number(m[2]);
    let yr = Number(m[3]);
    if (yr < 100) yr += yr >= 70 ? 1900 : 2000;
    if (mo && dy >= 1 && dy <= 31) {
      return `${yr}-${pad2(mo)}-${pad2(dy)}`;
    }
  }

  return null;
}

export function parseAmountCell(raw) {
  if (raw === null || raw === undefined) return { amount: 0, drCrHint: null };
  if (typeof raw === 'number') {
    if (isNaN(raw)) return { amount: 0, drCrHint: null };
    return {
      amount: Math.abs(Math.round(raw * 100) / 100),
      drCrHint: raw < 0 ? 'DR' : null
    };
  }

  let s = String(raw).trim();
  if (!s || s === '-' || s === '--' || /^nil$/i.test(s)) {
    return { amount: 0, drCrHint: null };
  }

  let drCrHint = null;
  if (/\b(dr|debit)\b/i.test(s) || /\(dr\)/i.test(s)) drCrHint = 'DR';
  else if (/\b(cr|credit)\b/i.test(s) || /\(cr\)/i.test(s)) drCrHint = 'CR';

  // Parentheses accounting negative e.g. (1,200.00)
  if (/^\(.*\)$/.test(s)) {
    drCrHint = 'DR';
    s = s.slice(1, -1);
  }

  // Strip currency prefixes/suffixes and words
  const cleaned = s
    .replace(/(inr|rs\.?|usd|eur|gbp|aed|₹|\$|€|£|,|\s)/gi, '')
    .replace(/(dr|cr|debit|credit|\(|\))/gi, '');

  const num = parseFloat(cleaned);
  if (isNaN(num) || num === 0) return { amount: 0, drCrHint: null };

  if (num < 0 && !drCrHint) drCrHint = 'DR';
  if (s.startsWith('+') && !drCrHint) drCrHint = 'CR';

  return {
    amount: Math.abs(Math.round(num * 100) / 100),
    drCrHint
  };
}

export function detectPaymentMode(narration) {
  const s = String(narration || '').toUpperCase();
  if (/\b(ATM|CASH|CSH|SELF WDL|ATM WDL)\b/.test(s)) {
    return 'Cash';
  }
  if (/\b(POS|ECOM|CARD|VISA|MASTERCARD|RUPAY|SWIPE|DEBIT CARD|CREDIT CARD)\b/.test(s)) {
    return 'Card';
  }
  if (/\b(UPI|GPAY|PHONEPE|PAYTM|BHIM|IMPS|NEFT|RTGS|ACH|NACH)\b/.test(s) || s.includes('@')) {
    return 'UPI';
  }
  return 'UPI';
}

export function detectCategory(narration, type) {
  const s = String(narration || '').toLowerCase();

  if (type === 'income') {
    if (/(salary|payroll|stipend|wages)/.test(s)) return 'Salary';
    if (/(dividend|interest|int\.pd|sbint|mutual fund|zerodha|groww|upstox)/.test(s)) return 'Investment';
    if (/(refund|cashback|reversal|rev\b)/.test(s)) return 'Gift / Refund';
    if (/(freelance|upwork|fiverr|client|consulting)/.test(s)) return 'Freelance';
    return 'Other';
  }

  // Expense keyword rules (Indian & global merchants)
  if (/(swiggy|zomato|restaurant|cafe|coffee|starbucks|mcdonald|kfc|domino|pizza|bakery|bakers|biryani|hotel|dining|eats|food)/.test(s)) {
    return 'Food & Dining';
  }
  if (/(blinkit|zepto|instamart|bigbasket|dmart|lulu|reliance smart|reliance fresh|supermarket|grocery|groceries|hypermarket|dairy|milk|vegetables|mart\b)/.test(s)) {
    return 'Groceries';
  }
  if (/(uber|ola|rapido|irctc|railway|metro|ksrtc|redbus|makemytrip|indigo|airlines|petrol|fuel|diesel|hpcl|bpcl|iocl|indian oil|bharat petroleum|shell|fastag|toll|parking)/.test(s)) {
    return 'Transport';
  }
  if (/(kseb|electricity|bescom|water bill|gas|indane|bharatgas|hp gas|jio|airtel|vodafone|bsnl|broadband|wifi|recharge|billdesk|bbps|dth|tataplay|postpaid|utility)/.test(s)) {
    return 'Bills & Utilities';
  }
  if (/(amazon|flipkart|myntra|ajio|meesho|nykaa|decathlon|ikea|zara|westside|zudio|mall|lifestyle|trends|shopping)/.test(s)) {
    return 'Shopping';
  }
  if (/(emi\b|loan|rent\b|housing|mortgage|bajaj fin|hdfc ltd|lic\b|insurance)/.test(s)) {
    return 'Rent & EMI';
  }
  if (/(apollo|pharmacy|medplus|netmeds|pharmeasy|1mg|hospital|clinic|doctor|dental|lab|diagnostic|medical|health|gym|cult)/.test(s)) {
    return 'Health';
  }
  if (/(netflix|spotify|youtube|prime video|hotstar|jiocinema|bookmyshow|pvr|inox|cinema|movie|steam|playstation|gaming)/.test(s)) {
    return 'Entertainment';
  }

  return 'Other';
}

function cleanDescription(raw) {
  const s = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!s) return 'Bank Statement Entry';
  return s.length > 140 ? s.slice(0, 137) + '...' : s;
}

export function parseSheetRowsToTransactions(rows, bankAccount = 'Primary Account') {
  if (!Array.isArray(rows) || rows.length === 0) return [];

  // Locate header row within first 45 rows (banks often put account info at the top)
  let headerIdx = -1;
  let colMap = {
    date: -1,
    desc: [],
    debit: -1,
    credit: -1,
    amount: -1,
    type: -1,
    balance: -1
  };

  const maxScan = Math.min(rows.length, 45);
  for (let i = 0; i < maxScan; i++) {
    const row = rows[i];
    if (!Array.isArray(row) || row.length < 2) continue;

    const norm = row.map((c) => String(c ?? '').toLowerCase().replace(/[^a-z0-9/ ]/g, ' ').replace(/\s+/g, ' ').trim());

    let dCol = -1;
    let descCols = [];
    let debCol = -1;
    let credCol = -1;
    let amtCol = -1;
    let typeCol = -1;
    let balCol = -1;

    norm.forEach((h, idx) => {
      if (!h) return;
      if (dCol === -1 && /\b(txn date|tran date|transaction date|value date|posting date|date)\b/.test(h)) {
        dCol = idx;
      } else if (/\b(narration|particulars|description|remarks|transaction details|details|memo|payee|merchant)\b/.test(h)) {
        descCols.push(idx);
      } else if (debCol === -1 && /\b(withdrawal|withdrawals|debit|dr amount|debit amount|withdrawal amt|paid out|money out)\b/.test(h) && !/credit|cr/.test(h)) {
        debCol = idx;
      } else if (credCol === -1 && /\b(deposit|deposits|credit|cr amount|credit amount|deposit amt|paid in|money in)\b/.test(h) && !/debit|dr/.test(h)) {
        credCol = idx;
      } else if (typeCol === -1 && (/\b(dr\/cr|cr\/dr|debit\/credit|txn type|transaction type|d\/c|indicator)\b/.test(h) || h === 'type' || h === 'dr cr')) {
        typeCol = idx;
      } else if (balCol === -1 && /\b(balance|closing bal|running bal|available bal)\b/.test(h)) {
        balCol = idx;
      } else if (amtCol === -1 && /\b(amount|transaction amount|txn amount|tran amount|amt)\b/.test(h)) {
        amtCol = idx;
      }
    });

    if (dCol !== -1 && (debCol !== -1 || credCol !== -1 || amtCol !== -1)) {
      headerIdx = i;
      colMap = {
        date: dCol,
        desc: descCols,
        debit: debCol,
        credit: credCol,
        amount: amtCol,
        type: typeCol,
        balance: balCol
      };
      break;
    }
  }

  // Fallback for headerless CSVs (e.g., Date, Description, Debit, Credit or Date, Description, Amount)
  let startRow = headerIdx + 1;
  if (headerIdx === -1) {
    for (let i = 0; i < Math.min(rows.length, 15); i++) {
      const r = rows[i];
      if (!Array.isArray(r) || r.length < 3) continue;
      if (parseFlexibleDate(r[0])) {
        startRow = i;
        colMap = {
          date: 0,
          desc: [1],
          debit: r.length >= 4 ? 2 : -1,
          credit: r.length >= 4 ? 3 : -1,
          amount: r.length === 3 ? 2 : -1,
          type: -1,
          balance: -1
        };
        break;
      }
    }
    if (colMap.date === -1) return [];
  }

  const parsed = [];

  for (let rIdx = startRow; rIdx < rows.length; rIdx++) {
    const row = rows[rIdx];
    if (!Array.isArray(row) || row.length === 0) continue;

    const dateStr = parseFlexibleDate(row[colMap.date]);
    if (!dateStr) continue;

    // Build description
    let rawDesc = '';
    if (colMap.desc.length > 0) {
      rawDesc = colMap.desc
        .map((idx) => String(row[idx] ?? '').trim())
        .filter(Boolean)
        .join(' - ');
    } else {
      // Pick longest non-numeric string column that isn't date
      rawDesc = row
        .filter((cell, idx) => idx !== colMap.date && idx !== colMap.debit && idx !== colMap.credit && idx !== colMap.amount && idx !== colMap.balance)
        .map((c) => String(c ?? '').trim())
        .filter((s) => s && isNaN(Number(s.replace(/,/g, ''))))
        .join(' ');
    }

    if (/\b(opening balance|closing balance|balance b\/f|balance c\/f|brought forward|carried forward)\b/i.test(rawDesc)) {
      continue;
    }

    let txType = null;
    let finalAmount = 0;

    // Case A: Separate Debit & Credit columns
    if (colMap.debit !== -1 || colMap.credit !== -1) {
      const deb = colMap.debit !== -1 ? parseAmountCell(row[colMap.debit]) : { amount: 0 };
      const cred = colMap.credit !== -1 ? parseAmountCell(row[colMap.credit]) : { amount: 0 };

      if (deb.amount > 0 && cred.amount === 0) {
        txType = 'expense';
        finalAmount = deb.amount;
      } else if (cred.amount > 0 && deb.amount === 0) {
        txType = 'income';
        finalAmount = cred.amount;
      } else if (deb.amount > 0 && cred.amount > 0) {
        // Rare: pick larger or check type col
        txType = cred.amount > deb.amount ? 'income' : 'expense';
        finalAmount = Math.max(deb.amount, cred.amount);
      }
    }

    // Case B: Single Amount column (+ optional Dr/Cr indicator column or +/- sign)
    if (!finalAmount && colMap.amount !== -1) {
      const amtInfo = parseAmountCell(row[colMap.amount]);
      if (amtInfo.amount > 0) {
        finalAmount = amtInfo.amount;
        let indicator = '';
        if (colMap.type !== -1) {
          indicator = String(row[colMap.type] ?? '').trim().toUpperCase();
        }
        if (/^(CR|CREDIT|C|INCOME|DEPOSIT|IN)/.test(indicator) || amtInfo.drCrHint === 'CR') {
          txType = 'income';
        } else if (/^(DR|DEBIT|D|EXPENSE|WITHDRAWAL|OUT)/.test(indicator) || amtInfo.drCrHint === 'DR') {
          txType = 'expense';
        } else {
          // Infer from narration if Dr/Cr column omitted
          txType = /\b(cr|credit|salary|refund|NEFT CR|UPI\/CR|IMPS\/CR|ACH C)\b/i.test(rawDesc)
            ? 'income'
            : 'expense';
        }
      }
    }

    if (!finalAmount || finalAmount <= 0 || !txType) continue;

    const description = cleanDescription(rawDesc);
    const paymentMode = detectPaymentMode(description);
    const category = detectCategory(description, txType);

    parsed.push({
      tempId: `imp_${rIdx}_${Math.random().toString(36).slice(2, 7)}`,
      date: dateStr,
      type: txType,
      amount: finalAmount,
      paymentMode,
      category,
      bankAccount,
      description,
      selected: true,
      isDuplicate: false
    });
  }

  return parsed;
}

// RFC-4180 compliant CSV / TSV parser
export function parseCSVText(text, bankAccount = 'Primary Account') {
  const clean = String(text || '').replace(/^\uFEFF/, '');
  const sampleLines = clean.split(/\r?\n/).slice(0, 20).join('\n');
  const tabCount = (sampleLines.match(/\t/g) || []).length;
  const semiCount = (sampleLines.match(/;/g) || []).length;
  const commaCount = (sampleLines.match(/,/g) || []).length;

  let delimiter = ',';
  if (tabCount > commaCount && tabCount > semiCount) delimiter = '\t';
  else if (semiCount > commaCount) delimiter = ';';

  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field);
        field = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && next === '\n') i++;
        row.push(field);
        if (row.some((c) => c.trim() !== '')) {
          rows.push(row);
        }
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }
  if (field || row.length > 0) {
    row.push(field);
    if (row.some((c) => c.trim() !== '')) rows.push(row);
  }

  return parseSheetRowsToTransactions(rows, bankAccount);
}

export function parseExcelArrayBuffer(arrayBuffer, bankAccount = 'Primary Account') {
  const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });
  let allParsed = [];
  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
    const items = parseSheetRowsToTransactions(rows, bankAccount);
    if (items.length > 0) {
      allParsed = allParsed.concat(items);
    }
  }
  return allParsed;
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      const base64 = res.includes(',') ? res.split(',')[1] : res;
      resolve(base64);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function parsePDFOrImageWithGemini(file, apiKey, bankAccount = 'Primary Account') {
  if (!apiKey) {
    throw new Error(
      'PDF & Screenshot statement extraction uses Gemini AI. Please save your free Gemini API key in Settings (⚙️), or upload a CSV / Excel (.xlsx/.xls) bank statement for 100% offline parsing.'
    );
  }

  const base64Data = await fileToBase64(file);
  const mimeType = file.type || (file.name.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');

  const prompt = `Extract every individual financial transaction from this bank or card statement into a JSON array.
Ignore opening balance, closing balance, and summary totals.
For each transaction return an object with:
- "date": string in "YYYY-MM-DD" format (remember Indian bank statements use DD/MM/YYYY or DD-MMM-YYYY)
- "type": "expense" (for debit / withdrawal / Dr / payment) or "income" (for credit / deposit / Cr / refund / salary)
- "amount": positive number (e.g. 450.50)
- "description": concise merchant or narration text
- "paymentMode": one of "UPI", "Card", or "Cash" based on narration
- "category": one of "Food & Dining", "Groceries", "Transport", "Bills & Utilities", "Shopping", "Rent & EMI", "Health", "Entertainment", "Salary", "Freelance", "Business", "Investment", "Gift / Refund", "Other"

Return ONLY valid JSON array.`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { inlineData: { mimeType, data: base64Data } },
              { text: prompt }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json'
        }
      })
    }
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || 'Gemini statement extraction failed');
  }

  const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
  let list;
  try {
    list = JSON.parse(rawText);
  } catch {
    const match = rawText.match(/\[[\s\S]*\]/);
    list = match ? JSON.parse(match[0]) : [];
  }

  if (!Array.isArray(list)) return [];

  return list
    .map((item, idx) => {
      const dateStr = parseFlexibleDate(item.date) || item.date;
      const amt = Math.abs(Number(item.amount || 0));
      if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !amt || amt <= 0) return null;
      const txType = item.type === 'income' ? 'income' : 'expense';
      const desc = cleanDescription(item.description || 'Statement Entry');
      const mode = ['UPI', 'Card', 'Cash'].includes(item.paymentMode)
        ? item.paymentMode
        : detectPaymentMode(desc);
      return {
        tempId: `ai_imp_${idx}_${Math.random().toString(36).slice(2, 7)}`,
        date: dateStr,
        type: txType,
        amount: Math.round(amt * 100) / 100,
        paymentMode: mode,
        category: item.category || detectCategory(desc, txType),
        bankAccount,
        description: desc,
        selected: true,
        isDuplicate: false
      };
    })
    .filter(Boolean);
}

export function markProbableDuplicates(candidates, existingTransactions) {
  return candidates.map((cand) => {
    const dup = existingTransactions.some((ex) => {
      if (ex.date !== cand.date) return false;
      if (ex.type !== cand.type) return false;
      if (Math.abs(Number(ex.amount) - Number(cand.amount)) > 0.01) return false;
      // Same date, type, and exact amount: check if bankAccount or description also overlaps
      const exBank = ex.bankAccount || 'Primary Account';
      if (exBank === cand.bankAccount) return true;
      return false;
    });

    return {
      ...cand,
      isDuplicate: dup,
      selected: !dup
    };
  });
}
