import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Wallet,
  Plus,
  ArrowUpRight,
  ArrowDownLeft,
  CreditCard,
  Banknote,
  Smartphone,
  Mic,
  Square,
  Play,
  Pause,
  Trash2,
  Edit3,
  FileText,
  Sparkles,
  Download,
  Share2,
  Settings,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
  Check,
  Calendar,
  BarChart3,
  LayoutGrid,
  Volume2,
  AlertCircle,
  Key,
  Upload,
  RefreshCw,
  Sun,
  Moon,
  Tag,
  TrendingUp,
  TrendingDown,
  FolderPlus,
  Landmark,
  FileSpreadsheet,
  CheckSquare,
  Square as SquareEmpty
} from 'lucide-react';
import {
  getAllTransactions,
  saveTransaction,
  deleteTransactionById,
  bulkImportTransactions
} from './db.js';
import {
  parseCSVText,
  parseExcelArrayBuffer,
  parsePDFOrImageWithGemini,
  markProbableDuplicates
} from './statementParser.js';

const CURRENCIES = [
  { code: 'INR', symbol: '₹', label: '₹ INR' },
  { code: 'USD', symbol: '$', label: '$ USD' },
  { code: 'EUR', symbol: '€', label: '€ EUR' },
  { code: 'GBP', symbol: '£', label: '£ GBP' },
  { code: 'AED', symbol: 'AED ', label: 'AED' }
];

const DEFAULT_EXPENSE_CATEGORIES = [
  'Food & Dining',
  'Groceries',
  'Transport',
  'Bills & Utilities',
  'Shopping',
  'Rent & EMI',
  'Health',
  'Entertainment',
  'Other'
];

const DEFAULT_INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business',
  'Investment',
  'Gift / Refund',
  'Other'
];

const DEFAULT_BANK_ACCOUNTS = [
  'Primary Account',
  'SBI',
  'HDFC Bank',
  'ICICI Bank',
  'Federal Bank',
  'Axis Bank',
  'Cash Wallet'
];

const PAYMENT_MODES = [
  {
    id: 'UPI',
    label: 'UPI',
    icon: Smartphone,
    pillLight: 'bg-teal-50 text-teal-700 border-teal-200',
    pillDark: 'dark:bg-teal-950/70 dark:text-teal-300 dark:border-teal-800',
    barColor: 'bg-teal-500'
  },
  {
    id: 'Card',
    label: 'Card',
    icon: CreditCard,
    pillLight: 'bg-amber-50 text-amber-700 border-amber-200',
    pillDark: 'dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800',
    barColor: 'bg-amber-500'
  },
  {
    id: 'Cash',
    label: 'Cash',
    icon: Banknote,
    pillLight: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    pillDark: 'dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800',
    barColor: 'bg-emerald-500'
  }
];

function formatLocalDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatPrettyDate(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  const todayStr = formatLocalDate(new Date());
  const yest = new Date();
  yest.setDate(yest.getDate() - 1);
  if (dateStr === todayStr) return 'Today';
  if (dateStr === formatLocalDate(yest)) return 'Yesterday';
  return dt.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatDuration(sec) {
  const s = Math.max(0, Math.round(sec || 0));
  const mins = Math.floor(s / 60);
  const rem = String(s % 60).padStart(2, '0');
  return `${mins}:${rem}`;
}

function formatAmount(num, currencySymbol, currencyCode) {
  const val = Number(num || 0);
  const locale = currencyCode === 'INR' ? 'en-IN' : 'en-US';
  return `${currencySymbol}${val.toLocaleString(locale, {
    minimumFractionDigits: val % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  })}`;
}

export default function App() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('home'); // 'home' | 'reports'

  // Theme State ('light' | 'dark')
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('pl_theme');
    if (saved === 'dark' || saved === 'light') return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('pl_theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#09090b' : '#0d9488');
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  // Custom Categories persisted in localStorage
  const [customExpenseCats, setCustomExpenseCats] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pl_custom_expense_cats') || '[]');
    } catch {
      return [];
    }
  });
  const [customIncomeCats, setCustomIncomeCats] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pl_custom_income_cats') || '[]');
    } catch {
      return [];
    }
  });

  // Custom Bank Accounts persisted in localStorage
  const [customBanks, setCustomBanks] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('pl_custom_banks') || '[]');
    } catch {
      return [];
    }
  });

  const allBankAccounts = useMemo(
    () => [...DEFAULT_BANK_ACCOUNTS, ...customBanks],
    [customBanks]
  );

  const allExpenseCategories = useMemo(
    () => [...DEFAULT_EXPENSE_CATEGORIES, ...customExpenseCats],
    [customExpenseCats]
  );
  const allIncomeCategories = useMemo(
    () => [...DEFAULT_INCOME_CATEGORIES, ...customIncomeCats],
    [customIncomeCats]
  );

  // Settings persisted in localStorage
  const [currencyCode, setCurrencyCode] = useState(() => localStorage.getItem('pl_currency') || 'INR');
  const [geminiApiKey, setGeminiApiKey] = useState(() => localStorage.getItem('pl_gemini_key') || '');
  const [showSettings, setShowSettings] = useState(false);
  const [tempApiKey, setTempApiKey] = useState('');
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');

  // Month selector + Quick Month Jump Modal
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [showMonthPicker, setShowMonthPicker] = useState(false);

  // Home & Reports Bank Account filter
  const [selectedBankFilter, setSelectedBankFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('All');

  // Add / Edit Modal state
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [txType, setTxType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [bankAccount, setBankAccount] = useState(DEFAULT_BANK_ACCOUNTS[0]);
  const [isAddingCustomBank, setIsAddingCustomBank] = useState(false);
  const [newBankInput, setNewBankInput] = useState('');
  const [category, setCategory] = useState(DEFAULT_EXPENSE_CATEGORIES[0]);
  const [isAddingCustomCat, setIsAddingCustomCat] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [date, setDate] = useState(() => formatLocalDate(new Date()));
  const [description, setDescription] = useState('');
  const [audioDataUrl, setAudioDataUrl] = useState(null);
  const [audioDuration, setAudioDuration] = useState(0);
  const [formError, setFormError] = useState('');

  // Bank Statement Importer Modal State
  const [showStatementModal, setShowStatementModal] = useState(false);
  const [importBankName, setImportBankName] = useState(DEFAULT_BANK_ACCOUNTS[1]); // e.g. SBI
  const [isAddingImportBank, setIsAddingImportBank] = useState(false);
  const [newImportBankInput, setNewImportBankInput] = useState('');
  const [importParsing, setImportParsing] = useState(false);
  const [importError, setImportError] = useState('');
  const [parsedPreview, setParsedPreview] = useState([]);
  const [importedFileNames, setImportedFileNames] = useState([]);

  // Audio Recorder state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recTimerRef = useRef(null);
  const recStartRef = useRef(0);

  // Inline Audio Player state
  const [playingId, setPlayingId] = useState(null);
  const audioPlayerRef = useRef(null);

  // Reports & AI state
  const [reportRangePreset, setReportRangePreset] = useState('thisMonth');
  const [reportBankFilter, setReportBankFilter] = useState('All');
  const [startDate, setStartDate] = useState(() => {
    const now = new Date();
    return formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1));
  });
  const [endDate, setEndDate] = useState(() => formatLocalDate(new Date()));
  const [aiQuestion, setAiQuestion] = useState('');
  const [aiInsight, setAiInsight] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const currencyObj = useMemo(
    () => CURRENCIES.find((c) => c.code === currencyCode) || CURRENCIES[0],
    [currencyCode]
  );

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3200);
  };

  useEffect(() => {
    getAllTransactions()
      .then((items) => setTransactions(items))
      .catch((err) => console.error('Failed loading DB:', err))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      if (isRecording) stopRecording();
      if (showFormModal) setShowFormModal(false);
      else if (showStatementModal) setShowStatementModal(false);
      else if (showSettings) setShowSettings(false);
      else if (showMonthPicker) setShowMonthPicker(false);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [showFormModal, showStatementModal, showSettings, showMonthPicker, isRecording]);

  const openModalWithHistory = (setter) => {
    window.history.pushState({ modal: true }, '');
    setter(true);
  };

  useEffect(() => {
    return () => {
      if (audioPlayerRef.current) audioPlayerRef.current.pause();
      if (recTimerRef.current) clearInterval(recTimerRef.current);
    };
  }, []);

  const handleCurrencyChange = (code) => {
    setCurrencyCode(code);
    localStorage.setItem('pl_currency', code);
  };

  const handleSaveSettings = () => {
    const trimmed = tempApiKey.trim();
    setGeminiApiKey(trimmed);
    localStorage.setItem('pl_gemini_key', trimmed);
    setSettingsSavedMsg('Settings saved on your phone!');
    setTimeout(() => setSettingsSavedMsg(''), 2500);
  };

  // Add Custom Bank Helper
  const createCustomBank = (rawName, onSelect) => {
    const cleaned = rawName.trim();
    if (!cleaned) return;
    const exists = allBankAccounts.find((b) => b.toLowerCase() === cleaned.toLowerCase());
    if (exists) {
      onSelect(exists);
      return;
    }
    const updated = [...customBanks, cleaned];
    setCustomBanks(updated);
    localStorage.setItem('pl_custom_banks', JSON.stringify(updated));
    onSelect(cleaned);
    showToast(`Added "${cleaned}" account`);
  };

  const handleDeleteCustomBank = (bankName) => {
    const updated = customBanks.filter((b) => b !== bankName);
    setCustomBanks(updated);
    localStorage.setItem('pl_custom_banks', JSON.stringify(updated));
    if (bankAccount === bankName) setBankAccount(DEFAULT_BANK_ACCOUNTS[0]);
    if (importBankName === bankName) setImportBankName(DEFAULT_BANK_ACCOUNTS[0]);
    if (selectedBankFilter === bankName) setSelectedBankFilter('All');
    showToast(`Removed "${bankName}"`);
  };

  // Add Custom Category Handler
  const handleCreateCustomCategory = () => {
    const cleaned = newCategoryInput.trim();
    if (!cleaned) return;
    const currentList = txType === 'expense' ? allExpenseCategories : allIncomeCategories;
    const exists = currentList.find((c) => c.toLowerCase() === cleaned.toLowerCase());
    if (exists) {
      setCategory(exists);
      setNewCategoryInput('');
      setIsAddingCustomCat(false);
      return;
    }

    if (txType === 'expense') {
      const updated = [...customExpenseCats, cleaned];
      setCustomExpenseCats(updated);
      localStorage.setItem('pl_custom_expense_cats', JSON.stringify(updated));
    } else {
      const updated = [...customIncomeCats, cleaned];
      setCustomIncomeCats(updated);
      localStorage.setItem('pl_custom_income_cats', JSON.stringify(updated));
    }
    setCategory(cleaned);
    setNewCategoryInput('');
    setIsAddingCustomCat(false);
    showToast(`Added "${cleaned}" category`);
  };

  const handleDeleteCustomCategory = (catName) => {
    if (txType === 'expense') {
      const updated = customExpenseCats.filter((c) => c !== catName);
      setCustomExpenseCats(updated);
      localStorage.setItem('pl_custom_expense_cats', JSON.stringify(updated));
      if (category === catName) setCategory(DEFAULT_EXPENSE_CATEGORIES[0]);
    } else {
      const updated = customIncomeCats.filter((c) => c !== catName);
      setCustomIncomeCats(updated);
      localStorage.setItem('pl_custom_income_cats', JSON.stringify(updated));
      if (category === catName) setCategory(DEFAULT_INCOME_CATEGORIES[0]);
    }
    showToast(`Removed "${catName}"`);
  };

  // Statement File Upload & Multi-File Parsing Handler
  const handleOpenStatementImporter = () => {
    setImportError('');
    setParsedPreview([]);
    setImportedFileNames([]);
    setIsAddingImportBank(false);
    setNewImportBankInput('');
    openModalWithHistory(setShowStatementModal);
  };

  const handleStatementFilesSelected = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setImportError('');
    setImportParsing(true);
    const names = files.map((f) => f.name);
    setImportedFileNames(names);

    let combined = [];
    const errors = [];

    for (const file of files) {
      const lower = file.name.toLowerCase();
      try {
        if (lower.endsWith('.csv') || lower.endsWith('.txt') || lower.endsWith('.tsv')) {
          const text = await file.text();
          const rows = parseCSVText(text, importBankName);
          if (rows.length === 0) {
            errors.push(`${file.name}: Could not find valid Date/Amount columns.`);
          } else {
            combined = combined.concat(rows);
          }
        } else if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
          const buf = await file.arrayBuffer();
          const rows = parseExcelArrayBuffer(buf, importBankName);
          if (rows.length === 0) {
            errors.push(`${file.name}: Could not detect statement transactions in sheet.`);
          } else {
            combined = combined.concat(rows);
          }
        } else if (
          lower.endsWith('.pdf') ||
          lower.endsWith('.png') ||
          lower.endsWith('.jpg') ||
          lower.endsWith('.jpeg') ||
          lower.endsWith('.webp')
        ) {
          const rows = await parsePDFOrImageWithGemini(file, geminiApiKey, importBankName);
          if (rows.length === 0) {
            errors.push(`${file.name}: No transactions found in PDF/Image.`);
          } else {
            combined = combined.concat(rows);
          }
        } else {
          errors.push(`${file.name}: Unsupported file format. Use CSV, XLSX, XLS, PDF, or Image.`);
        }
      } catch (err) {
        errors.push(`${file.name}: ${err.message || 'Failed to parse statement.'}`);
      }
    }

    // Sort newest first & mark probable duplicates against existing device DB
    combined.sort((a, b) => b.date.localeCompare(a.date));
    const checkedList = markProbableDuplicates(combined, transactions);

    setParsedPreview(checkedList);
    if (errors.length > 0) {
      setImportError(errors.join(' | '));
    } else if (checkedList.length === 0) {
      setImportError('No transactions could be extracted from the selected file(s).');
    }
    setImportParsing(false);
    e.target.value = '';
  };

  // Update bankAccount on already-parsed preview rows if user switches bank dropdown
  const handleChangeImportBank = (newBank) => {
    setImportBankName(newBank);
    if (parsedPreview.length > 0) {
      const updated = markProbableDuplicates(
        parsedPreview.map((r) => ({ ...r, bankAccount: newBank })),
        transactions
      );
      setParsedPreview(updated);
    }
  };

  const togglePreviewRow = (tempId) => {
    setParsedPreview((prev) =>
      prev.map((item) => (item.tempId === tempId ? { ...item, selected: !item.selected } : item))
    );
  };

  const cyclePreviewRowMode = (tempId) => {
    const order = ['UPI', 'Card', 'Cash'];
    setParsedPreview((prev) =>
      prev.map((item) => {
        if (item.tempId !== tempId) return item;
        const nextMode = order[(order.indexOf(item.paymentMode) + 1) % order.length];
        return { ...item, paymentMode: nextMode };
      })
    );
  };

  const importSummaryStats = useMemo(() => {
    const selectedRows = parsedPreview.filter((r) => r.selected);
    const dupCount = parsedPreview.filter((r) => r.isDuplicate).length;
    let inc = 0;
    let exp = 0;
    let minDate = '';
    let maxDate = '';
    for (const r of selectedRows) {
      if (r.type === 'income') inc += r.amount;
      else exp += r.amount;
      if (!minDate || r.date < minDate) minDate = r.date;
      if (!maxDate || r.date > maxDate) maxDate = r.date;
    }
    return {
      selectedCount: selectedRows.length,
      dupCount,
      inc,
      exp,
      minDate,
      maxDate
    };
  }, [parsedPreview]);

  const handleConfirmStatementImport = async () => {
    const selectedRows = parsedPreview.filter((r) => r.selected);
    if (selectedRows.length === 0) {
      setImportError('Select at least one transaction to import.');
      return;
    }

    const now = Date.now();
    const toSave = selectedRows.map((r, idx) => ({
      id: `stmt_${now}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      type: r.type,
      amount: r.amount,
      paymentMode: r.paymentMode || 'UPI',
      category: r.category || 'Other',
      bankAccount: r.bankAccount || importBankName,
      date: r.date,
      description: r.description,
      audioDataUrl: null,
      audioDuration: 0,
      createdAt: now + idx
    }));

    try {
      await bulkImportTransactions(toSave);
      const updated = await getAllTransactions();
      setTransactions(updated);

      // Jump to the latest imported transaction's month so the user sees their imported past data right away!
      if (importSummaryStats.maxDate) {
        const [yr, mo] = importSummaryStats.maxDate.split('-').map(Number);
        if (yr && mo) {
          setSelectedMonth({ year: yr, month: mo - 1 });
        }
      }

      setShowStatementModal(false);
      setParsedPreview([]);
      showToast(`Imported ${toSave.length} transactions (${importBankName})`);
    } catch (err) {
      console.error(err);
      setImportError('Failed saving imported transactions to phone storage.');
    }
  };

  // Audio playback helper
  const togglePlayAudio = (id, dataUrl) => {
    if (!dataUrl) return;
    if (playingId === id && audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      setPlayingId(null);
      return;
    }
    if (audioPlayerRef.current) audioPlayerRef.current.pause();
    const audio = new Audio(dataUrl);
    audioPlayerRef.current = audio;
    setPlayingId(id);
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => {
      setPlayingId(null);
      showToast('Could not play audio clip');
    };
    audio.play().catch(() => {
      setPlayingId(null);
      showToast('Audio playback blocked');
    });
  };

  // Voice recording helpers
  const startRecording = async () => {
    setFormError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setFormError('Microphone recording is not supported on this device.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const candidates = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus'
      ];
      let chosenMime = '';
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported) {
        for (const mime of candidates) {
          if (MediaRecorder.isTypeSupported(mime)) {
            chosenMime = mime;
            break;
          }
        }
      }

      const options = chosenMime
        ? { mimeType: chosenMime, audioBitsPerSecond: 32000 }
        : { audioBitsPerSecond: 32000 };

      const recorder = new MediaRecorder(stream, options);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        const elapsed = Math.max(1, Math.round((Date.now() - recStartRef.current) / 1000));
        const blob = new Blob(audioChunksRef.current, {
          type: recorder.mimeType || 'audio/webm'
        });
        const reader = new FileReader();
        reader.onloadend = () => {
          setAudioDataUrl(reader.result);
          setAudioDuration(elapsed);
        };
        reader.readAsDataURL(blob);
        stream.getTracks().forEach((t) => t.stop());
      };

      mediaRecorderRef.current = recorder;
      recStartRef.current = Date.now();
      setRecordingSeconds(0);
      setIsRecording(true);
      recorder.start();

      recTimerRef.current = setInterval(() => {
        const sec = Math.floor((Date.now() - recStartRef.current) / 1000);
        setRecordingSeconds(sec);
        if (sec >= 45) stopRecording();
      }, 500);
    } catch (err) {
      console.error(err);
      setFormError('Microphone permission denied. Allow mic access in Android Settings.');
    }
  };

  const stopRecording = () => {
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  // Open Add / Edit Modal
  const handleOpenAdd = () => {
    setEditingId(null);
    setTxType('expense');
    setAmount('');
    setPaymentMode('UPI');
    setBankAccount(selectedBankFilter !== 'All' ? selectedBankFilter : allBankAccounts[0]);
    setIsAddingCustomBank(false);
    setNewBankInput('');
    setCategory(allExpenseCategories[0]);
    setIsAddingCustomCat(false);
    setNewCategoryInput('');
    setDate(formatLocalDate(new Date()));
    setDescription('');
    setAudioDataUrl(null);
    setAudioDuration(0);
    setFormError('');
    openModalWithHistory(setShowFormModal);
  };

  const handleOpenEdit = (tx) => {
    setEditingId(tx.id);
    setTxType(tx.type);
    setAmount(String(tx.amount));
    setPaymentMode(tx.paymentMode || 'UPI');
    setBankAccount(tx.bankAccount || allBankAccounts[0]);
    setIsAddingCustomBank(false);
    setNewBankInput('');
    setCategory(tx.category || (tx.type === 'expense' ? allExpenseCategories[0] : allIncomeCategories[0]));
    setIsAddingCustomCat(false);
    setNewCategoryInput('');
    setDate(tx.date);
    setDescription(tx.description || '');
    setAudioDataUrl(tx.audioDataUrl || null);
    setAudioDuration(tx.audioDuration || 0);
    setFormError('');
    openModalWithHistory(setShowFormModal);
  };

  const handleSaveTransaction = async (e) => {
    e.preventDefault();
    if (isRecording) {
      setFormError('Please stop voice recording before saving.');
      return;
    }
    const parsedAmt = parseFloat(amount);
    if (!parsedAmt || parsedAmt <= 0) {
      setFormError('Please enter a valid amount greater than 0.');
      return;
    }
    if (!date) {
      setFormError('Please select a date.');
      return;
    }

    const item = {
      id: editingId || `tx_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: txType,
      amount: Math.round(parsedAmt * 100) / 100,
      paymentMode,
      bankAccount: bankAccount || 'Primary Account',
      category: category || 'Other',
      date,
      description: description.trim(),
      audioDataUrl: audioDataUrl || null,
      audioDuration: audioDataUrl ? audioDuration : 0,
      createdAt: editingId
        ? (transactions.find((t) => t.id === editingId)?.createdAt || Date.now())
        : Date.now()
    };

    try {
      await saveTransaction(item);
      const updated = await getAllTransactions();
      setTransactions(updated);
      setShowFormModal(false);
      showToast(editingId ? 'Entry updated' : 'Entry saved');
    } catch (err) {
      console.error(err);
      setFormError('Failed to save transaction on device.');
    }
  };

  const handleDeleteTransaction = async (id) => {
    if (!window.confirm('Delete this transaction permanently?')) return;
    await deleteTransactionById(id);
    const updated = await getAllTransactions();
    setTransactions(updated);
    showToast('Transaction deleted');
  };

  // Monthly Navigation + Available Past Months list
  const shiftMonth = (delta) => {
    setSelectedMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const monthLabel = useMemo(() => {
    const d = new Date(selectedMonth.year, selectedMonth.month, 1);
    return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  }, [selectedMonth]);

  // Distinct months that have recorded/imported data for 1-tap past month jumping
  const monthsWithData = useMemo(() => {
    const map = new Map();
    for (const t of transactions) {
      if (!t.date || t.date.length < 7) continue;
      const ym = t.date.slice(0, 7);
      map.set(ym, (map.get(ym) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([ym, count]) => {
        const [yr, mo] = ym.split('-').map(Number);
        const dt = new Date(yr, mo - 1, 1);
        return {
          ym,
          year: yr,
          month: mo - 1,
          label: dt.toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
          count
        };
      });
  }, [transactions]);

  // Distinct Bank Accounts currently used or configured
  const usedBankAccounts = useMemo(() => {
    const set = new Set();
    for (const t of transactions) {
      set.add(t.bankAccount || 'Primary Account');
    }
    return Array.from(set);
  }, [transactions]);

  const monthlyTransactions = useMemo(() => {
    const prefix = `${selectedMonth.year}-${String(selectedMonth.month + 1).padStart(2, '0')}`;
    return transactions.filter((t) => {
      if (!t.date || !t.date.startsWith(prefix)) return false;
      if (selectedBankFilter !== 'All' && (t.bankAccount || 'Primary Account') !== selectedBankFilter) {
        return false;
      }
      return true;
    });
  }, [transactions, selectedMonth, selectedBankFilter]);

  const monthlyStats = useMemo(() => {
    let income = 0;
    let expense = 0;
    const byMode = { UPI: 0, Card: 0, Cash: 0 };
    for (const t of monthlyTransactions) {
      if (t.type === 'income') {
        income += t.amount;
      } else {
        expense += t.amount;
        byMode[t.paymentMode || 'UPI'] = (byMode[t.paymentMode || 'UPI'] || 0) + t.amount;
      }
    }
    const spentPct = income > 0 ? Math.min(100, Math.round((expense / income) * 100)) : 0;
    return { income, expense, balance: income - expense, byMode, spentPct };
  }, [monthlyTransactions]);

  const filteredHomeTransactions = useMemo(() => {
    return monthlyTransactions.filter((t) => {
      if (activeFilter === 'expense' && t.type !== 'expense') return false;
      if (activeFilter === 'income' && t.type !== 'income') return false;
      if (['UPI', 'Card', 'Cash'].includes(activeFilter) && t.paymentMode !== activeFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchDesc = (t.description || '').toLowerCase().includes(q);
        const matchCat = (t.category || '').toLowerCase().includes(q);
        const matchMode = (t.paymentMode || '').toLowerCase().includes(q);
        const matchBank = (t.bankAccount || '').toLowerCase().includes(q);
        if (!matchDesc && !matchCat && !matchMode && !matchBank) return false;
      }
      return true;
    });
  }, [monthlyTransactions, activeFilter, searchQuery]);

  const groupedTransactions = useMemo(() => {
    const groups = [];
    const map = new Map();
    for (const tx of filteredHomeTransactions) {
      if (!map.has(tx.date)) {
        const entry = { date: tx.date, label: formatPrettyDate(tx.date), items: [], dayNet: 0 };
        map.set(tx.date, entry);
        groups.push(entry);
      }
      const g = map.get(tx.date);
      g.items.push(tx);
      g.dayNet += tx.type === 'income' ? tx.amount : -tx.amount;
    }
    return groups;
  }, [filteredHomeTransactions]);

  // Report Period Presets
  const applyPreset = (preset) => {
    setReportRangePreset(preset);
    const now = new Date();
    if (preset === 'thisMonth') {
      setStartDate(formatLocalDate(new Date(now.getFullYear(), now.getMonth(), 1)));
      setEndDate(formatLocalDate(now));
    } else if (preset === 'lastMonth') {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      setStartDate(formatLocalDate(start));
      setEndDate(formatLocalDate(end));
    } else if (preset === 'last90') {
      const start = new Date(now);
      start.setDate(now.getDate() - 89);
      setStartDate(formatLocalDate(start));
      setEndDate(formatLocalDate(now));
    } else if (preset === 'last180') {
      const start = new Date(now);
      start.setDate(now.getDate() - 179);
      setStartDate(formatLocalDate(start));
      setEndDate(formatLocalDate(now));
    } else if (preset === 'thisYear') {
      setStartDate(formatLocalDate(new Date(now.getFullYear(), 0, 1)));
      setEndDate(formatLocalDate(now));
    } else if (preset === 'allTime') {
      if (transactions.length > 0) {
        const dates = transactions.map((t) => t.date).filter(Boolean).sort();
        setStartDate(dates[0]);
        setEndDate(dates[dates.length - 1]);
      }
    }
  };

  const reportTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (startDate && t.date < startDate) return false;
      if (endDate && t.date > endDate) return false;
      if (reportBankFilter !== 'All' && (t.bankAccount || 'Primary Account') !== reportBankFilter) {
        return false;
      }
      return true;
    });
  }, [transactions, startDate, endDate, reportBankFilter]);

  const reportSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    const modeTotals = { UPI: 0, Card: 0, Cash: 0 };
    const modeCounts = { UPI: 0, Card: 0, Cash: 0 };
    const categoryTotals = {};
    const bankStats = {};

    for (const t of reportTransactions) {
      const bName = t.bankAccount || 'Primary Account';
      if (!bankStats[bName]) {
        bankStats[bName] = { bank: bName, income: 0, expense: 0, count: 0 };
      }
      bankStats[bName].count += 1;

      if (t.type === 'income') {
        income += t.amount;
        bankStats[bName].income += t.amount;
      } else {
        expense += t.amount;
        bankStats[bName].expense += t.amount;
        const m = t.paymentMode || 'UPI';
        modeTotals[m] = (modeTotals[m] || 0) + t.amount;
        modeCounts[m] = (modeCounts[m] || 0) + 1;
        const c = t.category || 'Other';
        categoryTotals[c] = (categoryTotals[c] || 0) + t.amount;
      }
    }

    const sortedCategories = Object.entries(categoryTotals)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, val]) => ({
        category: cat,
        amount: val,
        pct: expense > 0 ? Math.round((val / expense) * 100) : 0
      }));

    const sortedBanks = Object.values(bankStats).sort((a, b) => b.expense - a.expense);
    const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;

    return {
      income,
      expense,
      net: income - expense,
      savingsRate,
      modeTotals,
      modeCounts,
      sortedCategories,
      sortedBanks,
      count: reportTransactions.length
    };
  }, [reportTransactions]);

  const handleExportCSV = async () => {
    if (reportTransactions.length === 0) {
      showToast('No transactions in selected period');
      return;
    }
    const headers = [
      'Date',
      'Bank Account',
      'Type',
      'Category',
      'Payment Mode',
      'Amount',
      'Currency',
      'Description',
      'Has Audio Note'
    ];
    const rows = reportTransactions.map((t) => [
      t.date,
      `"${(t.bankAccount || 'Primary Account').replace(/"/g, '""')}"`,
      t.type.toUpperCase(),
      `"${(t.category || '').replace(/"/g, '""')}"`,
      t.paymentMode || 'UPI',
      t.amount,
      currencyCode,
      `"${(t.description || '').replace(/"/g, '""')}"`,
      t.audioDataUrl ? 'Yes' : 'No'
    ]);
    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const filename = `PocketLedger_Report_${startDate}_to_${endDate}.csv`;

    try {
      const file = new File([csvContent], filename, { type: 'text/csv' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'PocketLedger Financial Report',
          text: `Financial report from ${startDate} to ${endDate}`,
          files: [file]
        });
        return;
      }
    } catch {
      // fallback
    }

    const dataUri = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', dataUri);
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('CSV Report exported!');
  };

  const handleBackupJSON = async () => {
    const payload = JSON.stringify({
      exportedAt: new Date().toISOString(),
      currencyCode,
      customExpenseCats,
      customIncomeCats,
      customBanks,
      transactions
    });
    const filename = `PocketLedger_Backup_${formatLocalDate(new Date())}.json`;
    try {
      const file = new File([payload], filename, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: 'PocketLedger Backup', files: [file] });
        return;
      }
    } catch {
      // fallback
    }
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup file ready');
  };

  const handleRestoreJSON = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        const list = Array.isArray(parsed) ? parsed : parsed.transactions;
        if (!Array.isArray(list)) throw new Error('Invalid backup file');
        if (Array.isArray(parsed.customExpenseCats)) {
          setCustomExpenseCats(parsed.customExpenseCats);
          localStorage.setItem('pl_custom_expense_cats', JSON.stringify(parsed.customExpenseCats));
        }
        if (Array.isArray(parsed.customIncomeCats)) {
          setCustomIncomeCats(parsed.customIncomeCats);
          localStorage.setItem('pl_custom_income_cats', JSON.stringify(parsed.customIncomeCats));
        }
        if (Array.isArray(parsed.customBanks)) {
          setCustomBanks(parsed.customBanks);
          localStorage.setItem('pl_custom_banks', JSON.stringify(parsed.customBanks));
        }
        await bulkImportTransactions(list);
        const updated = await getAllTransactions();
        setTransactions(updated);
        showToast(`Restored ${list.length} transactions!`);
      } catch {
        alert('Invalid backup JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const buildLocalFallbackInsights = () => {
    if (reportTransactions.length === 0) {
      return 'Add or import bank statements in this date range to generate personalized insights.';
    }
    const topCat = reportSummary.sortedCategories[0];
    const topMode = Object.entries(reportSummary.modeTotals).sort((a, b) => b[1] - a[1])[0];
    const topBank = reportSummary.sortedBanks[0];
    const lines = [
      `📊 Multi-Account Overview (${startDate} to ${endDate}):`,
      `• Total Income: ${formatAmount(reportSummary.income, currencyObj.symbol, currencyCode)} | Total Spent: ${formatAmount(reportSummary.expense, currencyObj.symbol, currencyCode)}`,
      `• Net Cashflow: ${formatAmount(reportSummary.net, currencyObj.symbol, currencyCode)} (${reportSummary.savingsRate}% savings rate)`,
      topBank && reportSummary.sortedBanks.length > 1
        ? `• Highest Spending Account: ${topBank.bank} (${formatAmount(topBank.expense, currencyObj.symbol, currencyCode)} spent across ${topBank.count} entries).`
        : '',
      topCat
        ? `• Top Expense Category: ${topCat.category} accounts for ${topCat.pct}% (${formatAmount(topCat.amount, currencyObj.symbol, currencyCode)}) of your spending.`
        : '',
      topMode && topMode[1] > 0
        ? `• Dominant Payment Method: ${topMode[0]} (${formatAmount(topMode[1], currencyObj.symbol, currencyCode)} across ${reportSummary.modeCounts[topMode[0]]} transactions).`
        : '',
      reportSummary.modeTotals.UPI > reportSummary.expense * 0.65
        ? `💡 UPI Habit Tip: Over 65% of your spending goes through UPI micro-payments. Setting a daily UPI cap can effortlessly trim impulse spends by 10–15%.`
        : `💡 Tip: Add your free Gemini API key in Settings (⚙️) for deep AI-powered analysis across all your imported bank statements!`
    ];
    return lines.filter(Boolean).join('\n');
  };

  const generateAIInsights = async () => {
    setAiError('');
    if (reportTransactions.length === 0) {
      setAiError('No transactions found in the selected time period.');
      return;
    }

    if (!geminiApiKey) {
      setAiInsight(buildLocalFallbackInsights());
      return;
    }

    setAiLoading(true);
    try {
      const sampleTx = reportTransactions.slice(0, 80).map((t) => ({
        date: t.date,
        bank: t.bankAccount || 'Primary Account',
        type: t.type,
        amount: t.amount,
        mode: t.paymentMode,
        category: t.category,
        note: t.description || ''
      }));

      const prompt = `You are a sharp, encouraging personal financial advisor analyzing a user's multi-bank finances from ${startDate} to ${endDate} in currency ${currencyCode} (${currencyObj.symbol}).

Summary Metrics:
- Account Filter: ${reportBankFilter}
- Total Income: ${reportSummary.income}
- Total Expense: ${reportSummary.expense}
- Net Balance: ${reportSummary.net} (Savings Rate: ${reportSummary.savingsRate}%)
- Bank Account Breakdown: ${JSON.stringify(reportSummary.sortedBanks)}
- Expense by Payment Mode: UPI=${reportSummary.modeTotals.UPI}, Card=${reportSummary.modeTotals.Card}, Cash=${reportSummary.modeTotals.Cash}
- Category Breakdown: ${JSON.stringify(reportSummary.sortedCategories)}
- Sample Transactions (up to 80): ${JSON.stringify(sampleTx)}
${aiQuestion.trim() ? `\nUser's Specific Question: "${aiQuestion.trim()}"` : ''}

Provide concise, mobile-friendly financial insights using clear bullet points and emojis (no markdown tables):
1. Cashflow & Multi-Bank Health Check
2. Payment Mode & Account Habits (UPI vs Card vs Cash & bank-specific patterns)
3. Specific Savings Opportunities referencing their actual descriptions/categories
4. One concrete action goal for next month${aiQuestion.trim() ? ' + direct answer to their question' : ''}.`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiApiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.4 }
          })
        }
      );

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error?.message || 'Gemini API request failed');
      }
      const reply = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!reply) throw new Error('Empty response from Gemini AI');
      setAiInsight(reply.trim());
    } catch (err) {
      console.error(err);
      setAiError(`AI Error: ${err.message}. Showing smart local breakdown below:`);
      setAiInsight(buildLocalFallbackInsights());
    } finally {
      setAiLoading(false);
    }
  };

  const activeCategoryList = txType === 'expense' ? allExpenseCategories : allIncomeCategories;
  const activeCustomList = txType === 'expense' ? customExpenseCats : customIncomeCats;

  return (
    <div className="min-h-screen bg-stone-100 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-col max-w-md mx-auto shadow-2xl relative pb-28 transition-colors duration-200">
      {/* Floating Toast */}
      {toastMsg && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-bold px-4 py-2.5 rounded-full shadow-xl flex items-center gap-2">
          <Check className="w-3.5 h-3.5 text-teal-400 dark:text-teal-600" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Clean Modern Top Header */}
      <header className="sticky top-0 z-30 bg-stone-100/85 dark:bg-zinc-950/85 backdrop-blur-md px-4 pt-4 pb-3 border-b border-stone-200/80 dark:border-zinc-800/80">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-teal-600 dark:bg-teal-500 flex items-center justify-center shadow-sm">
              <Wallet className="w-4 h-4 text-white" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight leading-none text-zinc-900 dark:text-white">
                PocketLedger
              </h1>
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 mt-0.5">
                Multi-Bank & AI Tracker
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Import Bank Statement Shortcut */}
            <button
              onClick={handleOpenStatementImporter}
              title="Import Past Bank Statement"
              className="px-2.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-[11px] font-extrabold flex items-center gap-1 shadow-sm active:scale-95 transition"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Import</span>
            </button>

            {/* Light / Dark Theme Switcher */}
            <button
              onClick={toggleTheme}
              aria-label="Toggle Light or Dark Theme"
              className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-zinc-700 dark:text-amber-400 shadow-sm active:scale-95 transition"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              onClick={() => {
                setTempApiKey(geminiApiKey);
                openModalWithHistory(setShowSettings);
              }}
              aria-label="Open Settings"
              className="p-2 rounded-xl bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 shadow-sm active:scale-95 transition"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT */}
      {activeTab === 'home' ? (
        <main className="flex-1 px-4 pt-3 space-y-4">
          {/* Multi-Bank Account Selector Pills */}
          {usedBankAccounts.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              <button
                onClick={() => setSelectedBankFilter('All')}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap flex items-center gap-1.5 transition ${
                  selectedBankFilter === 'All'
                    ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 shadow-sm'
                    : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-stone-200 dark:border-zinc-800'
                }`}
              >
                <Landmark className="w-3.5 h-3.5" />
                <span>All Accounts</span>
              </button>
              {usedBankAccounts.map((bName) => (
                <button
                  key={bName}
                  onClick={() => setSelectedBankFilter(bName)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                    selectedBankFilter === bName
                      ? 'bg-teal-600 dark:bg-teal-500 text-white shadow-sm'
                      : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-stone-200 dark:border-zinc-800'
                  }`}
                >
                  {bName}
                </button>
              ))}
            </div>
          )}

          {/* Bento Summary Grid */}
          <section className="space-y-2.5">
            {/* Top Balance + Month Switcher Bento Card */}
            <div className="bg-white dark:bg-zinc-900 rounded-3xl p-4 border border-stone-200/90 dark:border-zinc-800 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                  {selectedBankFilter === 'All' ? 'Net Cashflow' : `${selectedBankFilter} Net`}
                </span>

                {/* Compact Month Pill (Tap center label to jump to any past month!) */}
                <div className="inline-flex items-center gap-1 bg-stone-100 dark:bg-zinc-800 rounded-full p-1">
                  <button
                    onClick={() => shiftMonth(-1)}
                    className="p-1 rounded-full hover:bg-white dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => openModalWithHistory(setShowMonthPicker)}
                    className="text-xs font-extrabold px-2 py-0.5 rounded-full hover:bg-white dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 flex items-center gap-1 transition"
                    title="Jump to any past month"
                  >
                    <Calendar className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                    <span>{monthLabel}</span>
                  </button>
                  <button
                    onClick={() => shiftMonth(1)}
                    className="p-1 rounded-full hover:bg-white dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 transition"
                    aria-label="Next month"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="mt-2 flex items-baseline justify-between">
                <h2
                  className={`text-3xl font-black tracking-tight ${
                    monthlyStats.balance < 0
                      ? 'text-rose-600 dark:text-rose-400'
                      : 'text-zinc-900 dark:text-white'
                  }`}
                >
                  {monthlyStats.balance < 0 ? '-' : ''}
                  {formatAmount(Math.abs(monthlyStats.balance), currencyObj.symbol, currencyCode)}
                </h2>
                {monthlyStats.income > 0 && (
                  <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300">
                    {monthlyStats.spentPct}% spent
                  </span>
                )}
              </div>

              {monthlyStats.income > 0 && (
                <div className="w-full h-1.5 bg-stone-100 dark:bg-zinc-800 rounded-full overflow-hidden mt-3">
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      monthlyStats.spentPct > 90 ? 'bg-rose-500' : 'bg-teal-500'
                    }`}
                    style={{ width: `${monthlyStats.spentPct}%` }}
                  />
                </div>
              )}
            </div>

            {/* Income & Expense Split Cards */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-white dark:bg-zinc-900 rounded-2xl p-3.5 border border-stone-200/90 dark:border-zinc-800 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Income</p>
                  <p className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400 truncate mt-0.5">
                    +{formatAmount(monthlyStats.income, currencyObj.symbol, currencyCode)}
                  </p>
                </div>
              </div>

              <div className="bg-white dark:bg-zinc-900 rounded-2xl p-3.5 border border-stone-200/90 dark:border-zinc-800 flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <TrendingDown className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Spent</p>
                  <p className="text-sm font-extrabold text-rose-600 dark:text-rose-400 truncate mt-0.5">
                    -{formatAmount(monthlyStats.expense, currencyObj.symbol, currencyCode)}
                  </p>
                </div>
              </div>
            </div>

            {/* 3-Column Payment Mode Bento Strip */}
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_MODES.map((m) => {
                const Icon = m.icon;
                return (
                  <div
                    key={m.id}
                    className="bg-white dark:bg-zinc-900 rounded-2xl px-3 py-2.5 border border-stone-200/90 dark:border-zinc-800"
                  >
                    <div className="flex items-center gap-1.5 text-zinc-500 dark:text-zinc-400">
                      <Icon className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                      <span className="text-[11px] font-bold">{m.label}</span>
                    </div>
                    <p className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100 mt-1 truncate">
                      {formatAmount(monthlyStats.byMode[m.id] || 0, currencyObj.symbol, currencyCode)}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Past Months Bank Statement Callout Card */}
            <button
              onClick={handleOpenStatementImporter}
              className="w-full bg-gradient-to-r from-teal-600/10 via-emerald-600/10 to-teal-600/10 dark:from-teal-950/60 dark:to-emerald-950/60 border border-teal-300/60 dark:border-teal-800/80 rounded-2xl px-3.5 py-2.5 flex items-center justify-between text-left active:scale-[0.99] transition"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center shrink-0">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-zinc-900 dark:text-white truncate">
                    Upload Bank Statements (Past Months)
                  </p>
                  <p className="text-[11px] text-zinc-600 dark:text-zinc-400 truncate">
                    Import CSV, Excel, or PDF from SBI, HDFC, ICICI & more
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
            </button>
          </section>

          {/* Search & Filter Chips */}
          <section className="space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search notes, categories, bank, UPI..."
                className="w-full bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 rounded-2xl pl-10 pr-9 py-2.5 text-xs font-medium border border-stone-200 dark:border-zinc-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {[
                { id: 'All', label: 'All Entries' },
                { id: 'expense', label: 'Expenses' },
                { id: 'income', label: 'Incomes' },
                { id: 'UPI', label: 'UPI' },
                { id: 'Card', label: 'Card' },
                { id: 'Cash', label: 'Cash' }
              ].map((chip) => (
                <button
                  key={chip.id}
                  onClick={() => setActiveFilter(chip.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                    activeFilter === chip.id
                      ? 'bg-teal-600 dark:bg-teal-500 text-white shadow-sm'
                      : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-stone-200 dark:border-zinc-800'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </section>

          {/* Date-Grouped Transactions Timeline */}
          <section className="space-y-4 pb-4">
            {loading ? (
              <div className="text-center py-10 text-xs text-zinc-400">Loading your ledger...</div>
            ) : groupedTransactions.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 rounded-3xl p-7 text-center border border-stone-200 dark:border-zinc-800 space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-teal-50 dark:bg-teal-950 text-teal-600 dark:text-teal-400 flex items-center justify-center mx-auto">
                  <Wallet className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-zinc-800 dark:text-zinc-100">
                    No entries in {monthLabel}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                    Add a manual entry below or upload a monthly bank statement to populate past months automatically.
                  </p>
                </div>
                <button
                  onClick={handleOpenStatementImporter}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-600 text-white text-xs font-extrabold shadow-sm"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Bank Statement</span>
                </button>
              </div>
            ) : (
              groupedTransactions.map((group) => (
                <div key={group.date} className="space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      {group.label}
                    </span>
                    <span
                      className={`text-[11px] font-bold ${
                        group.dayNet >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-zinc-500 dark:text-zinc-400'
                      }`}
                    >
                      {group.dayNet >= 0 ? '+' : '-'}
                      {formatAmount(Math.abs(group.dayNet), currencyObj.symbol, currencyCode)}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {group.items.map((tx) => {
                      const modeMeta =
                        PAYMENT_MODES.find((m) => m.id === tx.paymentMode) || PAYMENT_MODES[0];
                      const ModeIcon = modeMeta.icon;
                      const isPlaying = playingId === tx.id;
                      const txBank = tx.bankAccount || 'Primary Account';

                      return (
                        <div
                          key={tx.id}
                          className="bg-white dark:bg-zinc-900 rounded-2xl p-3.5 border border-stone-200/90 dark:border-zinc-800 shadow-sm space-y-2.5"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <div
                                className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 ${
                                  tx.type === 'income'
                                    ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400'
                                    : 'bg-rose-50 dark:bg-rose-950/80 text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {tx.type === 'income' ? (
                                  <ArrowDownLeft className="w-5 h-5" />
                                ) : (
                                  <ArrowUpRight className="w-5 h-5" />
                                )}
                              </div>

                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                                    {tx.category}
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md border ${modeMeta.pillLight} ${modeMeta.pillDark}`}
                                  >
                                    <ModeIcon className="w-2.5 h-2.5" />
                                    {modeMeta.label}
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-stone-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-stone-200 dark:border-zinc-700">
                                    <Landmark className="w-2.5 h-2.5" />
                                    {txBank}
                                  </span>
                                </div>

                                {tx.description ? (
                                  <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1 break-words leading-relaxed">
                                    {tx.description}
                                  </p>
                                ) : (
                                  <p className="text-[11px] italic text-zinc-400 dark:text-zinc-600 mt-0.5">
                                    No description
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <p
                                className={`text-sm font-black ${
                                  tx.type === 'income'
                                    ? 'text-emerald-600 dark:text-emerald-400'
                                    : 'text-zinc-900 dark:text-white'
                                }`}
                              >
                                {tx.type === 'income' ? '+' : '-'}
                                {formatAmount(tx.amount, currencyObj.symbol, currencyCode)}
                              </p>

                              <div className="flex items-center justify-end gap-1 mt-1.5">
                                <button
                                  onClick={() => handleOpenEdit(tx)}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-stone-100 dark:hover:bg-zinc-800"
                                  aria-label="Edit transaction"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteTransaction(tx.id)}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-stone-100 dark:hover:bg-zinc-800"
                                  aria-label="Delete transaction"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>

                          {tx.audioDataUrl && (
                            <div className="pt-2 border-t border-stone-100 dark:border-zinc-800 flex items-center justify-between">
                              <button
                                onClick={() => togglePlayAudio(tx.id, tx.audioDataUrl)}
                                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                                  isPlaying
                                    ? 'bg-teal-600 text-white'
                                    : 'bg-teal-50 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300'
                                }`}
                              >
                                {isPlaying ? (
                                  <Pause className="w-3.5 h-3.5" />
                                ) : (
                                  <Play className="w-3.5 h-3.5" />
                                )}
                                <span>{isPlaying ? 'Playing Voice Memo...' : 'Voice Reference'}</span>
                                <span className="opacity-75">({formatDuration(tx.audioDuration)})</span>
                              </button>
                              <Volume2 className="w-4 h-4 text-zinc-300 dark:text-zinc-600" />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </section>
        </main>
      ) : (
        /* ANALYTICS, REPORTS & AI INSIGHTS TAB */
        <main className="flex-1 px-4 pt-3 space-y-4 pb-6">
          {/* Date Period & Bank Filter Selector */}
          <div className="bg-white dark:bg-zinc-900 rounded-3xl p-4 border border-stone-200/90 dark:border-zinc-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold text-zinc-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                Report Period & Accounts
              </h2>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-stone-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                {reportSummary.count} entries
              </span>
            </div>

            <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {[
                { id: 'thisMonth', label: 'This Month' },
                { id: 'lastMonth', label: 'Last Month' },
                { id: 'last90', label: 'Last 3 Months' },
                { id: 'last180', label: 'Last 6 Months' },
                { id: 'thisYear', label: 'This Year' },
                { id: 'allTime', label: 'All Time' }
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => applyPreset(p.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                    reportRangePreset === p.id
                      ? 'bg-teal-600 dark:bg-teal-500 text-white'
                      : 'bg-stone-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Bank Filter inside Reports */}
            {usedBankAccounts.length > 0 && (
              <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                <button
                  onClick={() => setReportBankFilter('All')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition ${
                    reportBankFilter === 'All'
                      ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                      : 'bg-stone-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  All Banks
                </button>
                {usedBankAccounts.map((b) => (
                  <button
                    key={b}
                    onClick={() => setReportBankFilter(b)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition ${
                      reportBankFilter === b
                        ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                        : 'bg-stone-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div>
                <label className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1">
                  From Date
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setReportRangePreset('custom');
                    setStartDate(e.target.value);
                  }}
                  className="w-full bg-stone-50 dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 rounded-xl px-3 py-2 text-xs font-semibold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-zinc-500 dark:text-zinc-400 mb-1">
                  To Date
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setReportRangePreset('custom');
                    setEndDate(e.target.value);
                  }}
                  className="w-full bg-stone-50 dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 text-zinc-900 dark:text-zinc-100 rounded-xl px-3 py-2 text-xs font-semibold"
                />
              </div>
            </div>

            <button
              onClick={handleExportCSV}
              className="w-full mt-1 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 rounded-2xl py-2.5 px-4 text-xs font-extrabold flex items-center justify-center gap-2 active:scale-[0.99] transition"
            >
              <Share2 className="w-4 h-4 text-teal-400 dark:text-teal-600" />
              <span>Export / Share CSV Report</span>
            </button>
          </div>

          {/* Period Totals Summary */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-3 border border-stone-200/90 dark:border-zinc-800">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Income</p>
              <p className="text-sm font-black text-emerald-600 dark:text-emerald-400 mt-1 truncate">
                {formatAmount(reportSummary.income, currencyObj.symbol, currencyCode)}
              </p>
            </div>
            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-3 border border-stone-200/90 dark:border-zinc-800">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Expenses</p>
              <p className="text-sm font-black text-rose-600 dark:text-rose-400 mt-1 truncate">
                {formatAmount(reportSummary.expense, currencyObj.symbol, currencyCode)}
              </p>
            </div>
            <div className="bg-white dark:bg-zinc-900 rounded-2xl p-3 border border-stone-200/90 dark:border-zinc-800">
              <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">Saved</p>
              <p
                className={`text-sm font-black mt-1 truncate ${
                  reportSummary.net >= 0
                    ? 'text-teal-600 dark:text-teal-400'
                    : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {reportSummary.savingsRate}%
              </p>
            </div>
          </div>

          {/* Gemini AI Financial Advisor Card */}
          <div className="bg-gradient-to-br from-teal-900 via-zinc-900 to-emerald-950 text-white rounded-3xl p-4 shadow-lg space-y-3 border border-teal-800/40">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-teal-500/20 border border-teal-400/30 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold">AI Financial Advisor</h3>
                  <p className="text-[11px] text-teal-200/80">
                    {geminiApiKey ? 'Connected to Gemini AI' : 'Smart Local Analyzer'}
                  </p>
                </div>
              </div>
              {!geminiApiKey && (
                <button
                  onClick={() => {
                    setTempApiKey(geminiApiKey);
                    openModalWithHistory(setShowSettings);
                  }}
                  className="text-[11px] bg-white/15 hover:bg-white/25 px-2.5 py-1 rounded-xl font-bold text-amber-300"
                >
                  + API Key
                </button>
              )}
            </div>

            <input
              type="text"
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              placeholder="Ask e.g. 'Compare my SBI vs HDFC spending'"
              className="w-full bg-black/25 border border-white/15 rounded-xl px-3 py-2.5 text-xs text-white placeholder:text-zinc-400 focus:outline-none focus:border-teal-400"
            />

            <button
              onClick={generateAIInsights}
              disabled={aiLoading}
              className="w-full bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-zinc-950 font-extrabold text-xs py-2.5 rounded-xl flex items-center justify-center gap-2 shadow-md active:scale-[0.99] transition"
            >
              {aiLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Analyzing Period Data...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Generate Financial Insights</span>
                </>
              )}
            </button>

            {aiError && (
              <p className="text-[11px] text-amber-300 bg-amber-500/15 border border-amber-400/25 rounded-xl px-3 py-2">
                {aiError}
              </p>
            )}

            {aiInsight && (
              <div className="bg-black/30 rounded-2xl p-3.5 text-xs leading-relaxed whitespace-pre-line text-zinc-100 border border-white/10">
                {aiInsight}
              </div>
            )}
          </div>

          {/* Multi-Bank Account Summary Card */}
          {reportSummary.sortedBanks.length > 0 && (
            <div className="bg-white dark:bg-zinc-900 rounded-3xl p-4 border border-stone-200/90 dark:border-zinc-800 space-y-3">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                <Landmark className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Bank Accounts Summary</span>
              </h3>
              <div className="space-y-2.5">
                {reportSummary.sortedBanks.map((b) => (
                  <div
                    key={b.bank}
                    className="p-3 rounded-2xl bg-stone-50 dark:bg-zinc-800/60 border border-stone-200/70 dark:border-zinc-800 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-xs font-extrabold text-zinc-900 dark:text-white">
                        {b.bank}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {b.count} transactions
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-extrabold text-rose-600 dark:text-rose-400">
                        -{formatAmount(b.expense, currencyObj.symbol, currencyCode)}
                      </p>
                      {b.income > 0 && (
                        <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                          +{formatAmount(b.income, currencyObj.symbol, currencyCode)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Payment Method Breakdown */}
          <div className="bg-white dark:bg-zinc-900 rounded-3xl p-4 border border-stone-200/90 dark:border-zinc-800 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Payment Mode Breakdown
            </h3>
            {PAYMENT_MODES.map((m) => {
              const amt = reportSummary.modeTotals[m.id] || 0;
              const count = reportSummary.modeCounts[m.id] || 0;
              const pct =
                reportSummary.expense > 0 ? Math.round((amt / reportSummary.expense) * 100) : 0;
              const Icon = m.icon;

              return (
                <div key={m.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-zinc-700 dark:text-zinc-200 flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                      {m.label}
                      <span className="text-[11px] text-zinc-400 font-normal">({count})</span>
                    </span>
                    <span className="font-extrabold text-zinc-900 dark:text-white">
                      {formatAmount(amt, currencyObj.symbol, currencyCode)} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-stone-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${m.barColor}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Category Breakdown */}
          <div className="bg-white dark:bg-zinc-900 rounded-3xl p-4 border border-stone-200/90 dark:border-zinc-800 space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Category Spending
            </h3>
            {reportSummary.sortedCategories.length === 0 ? (
              <p className="text-xs text-zinc-400 py-2">No expenses recorded in this period.</p>
            ) : (
              reportSummary.sortedCategories.map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-zinc-700 dark:text-zinc-200">{item.category}</span>
                    <span className="font-extrabold text-zinc-900 dark:text-white">
                      {formatAmount(item.amount, currencyObj.symbol, currencyCode)} ({item.pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-stone-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-600 dark:bg-teal-500 rounded-full"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </main>
      )}

      {/* Floating Dock Navigation */}
      <div className="fixed bottom-4 left-0 right-0 max-w-md mx-auto px-4 z-30 pointer-events-none">
        <nav className="pointer-events-auto bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-stone-200 dark:border-zinc-800 rounded-3xl px-3 py-2 flex items-center justify-between shadow-xl">
          <button
            onClick={() => setActiveTab('home')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-extrabold transition ${
              activeTab === 'home'
                ? 'bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            <span>Ledger</span>
          </button>

          <button
            onClick={handleOpenAdd}
            className="bg-teal-600 hover:bg-teal-500 text-white px-5 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-1.5 shadow-md shadow-teal-600/25 active:scale-95 transition"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>New Entry</span>
          </button>

          <button
            onClick={() => setActiveTab('reports')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-extrabold transition ${
              activeTab === 'reports'
                ? 'bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300'
                : 'text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Insights</span>
          </button>
        </nav>
      </div>

      {/* QUICK MONTH JUMPER MODAL (For Past Months Navigation) */}
      {showMonthPicker && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end justify-center">
          <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-t-3xl p-5 max-h-[80vh] overflow-y-auto shadow-2xl space-y-4 border-t border-stone-200 dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-zinc-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                Jump to Month
              </h2>
              <button
                onClick={() => setShowMonthPicker(false)}
                className="p-2 rounded-full bg-stone-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {monthsWithData.length > 0 ? (
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase text-zinc-500 dark:text-zinc-400">
                  Months With Recorded / Imported Data
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {monthsWithData.map((m) => {
                    const active =
                      m.year === selectedMonth.year && m.month === selectedMonth.month;
                    return (
                      <button
                        key={m.ym}
                        onClick={() => {
                          setSelectedMonth({ year: m.year, month: m.month });
                          setShowMonthPicker(false);
                        }}
                        className={`p-3 rounded-2xl border text-left transition flex items-center justify-between ${
                          active
                            ? 'bg-teal-600 text-white border-teal-600'
                            : 'bg-stone-50 dark:bg-zinc-800 border-stone-200 dark:border-zinc-700 text-zinc-800 dark:text-zinc-100'
                        }`}
                      >
                        <span className="text-xs font-extrabold">{m.label}</span>
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            active
                              ? 'bg-white/20 text-white'
                              : 'bg-stone-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300'
                          }`}
                        >
                          {m.count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                No past months recorded yet. Upload a bank statement to populate past months!
              </p>
            )}
          </div>
        </div>
      )}

      {/* MULTI-BANK STATEMENT & PAST MONTHS IMPORTER MODAL */}
      {showStatementModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end justify-center">
          <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-t-3xl p-5 max-h-[92vh] overflow-y-auto shadow-2xl space-y-4 border-t border-stone-200 dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-extrabold text-zinc-900 dark:text-white flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                  Import Bank Statement
                </h2>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Add past months' data from your bank accounts
                </p>
              </div>
              <button
                onClick={() => setShowStatementModal(false)}
                className="p-2 rounded-full bg-stone-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Step 1: Select or Create Bank Account */}
            <div className="space-y-2 bg-stone-50 dark:bg-zinc-800/60 p-3.5 rounded-2xl border border-stone-200 dark:border-zinc-700">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-extrabold uppercase text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                  <Landmark className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                  <span>1. Which Bank Account is this statement for?</span>
                </label>
                <button
                  type="button"
                  onClick={() => setIsAddingImportBank((prev) => !prev)}
                  className="text-[11px] font-bold text-teal-600 dark:text-teal-400"
                >
                  {isAddingImportBank ? 'Cancel' : '+ Add Bank'}
                </button>
              </div>

              {isAddingImportBank && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={newImportBankInput}
                    onChange={(e) => setNewImportBankInput(e.target.value)}
                    placeholder="e.g., Kotak Mahindra / Canara Bank"
                    className="flex-1 bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 text-xs font-semibold text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      createCustomBank(newImportBankInput, handleChangeImportBank);
                      setNewImportBankInput('');
                      setIsAddingImportBank(false);
                    }}
                    className="bg-teal-600 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl"
                  >
                    Save
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 pt-1">
                {allBankAccounts.map((b) => {
                  const isCustom = customBanks.includes(b);
                  const selected = importBankName === b;
                  return (
                    <div key={b} className="inline-flex items-center">
                      <button
                        type="button"
                        onClick={() => handleChangeImportBank(b)}
                        className={`px-3 py-1.5 text-xs font-bold transition ${
                          isCustom ? 'rounded-l-xl' : 'rounded-xl'
                        } ${
                          selected
                            ? 'bg-teal-600 text-white'
                            : 'bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 border border-stone-200 dark:border-zinc-700'
                        }`}
                      >
                        {b}
                      </button>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomBank(b)}
                          className="px-1.5 py-1.5 rounded-r-xl text-xs bg-stone-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Step 2: Upload Statement File(s) */}
            <div className="space-y-2">
              <label className="block text-[11px] font-extrabold uppercase text-zinc-500 dark:text-zinc-400">
                2. Select Statement File(s)
              </label>

              <label className="w-full border-2 border-dashed border-teal-500/50 dark:border-teal-500/40 bg-teal-50/40 dark:bg-teal-950/25 hover:bg-teal-50 dark:hover:bg-teal-950/40 rounded-2xl p-4 flex flex-col items-center justify-center text-center cursor-pointer transition">
                {importParsing ? (
                  <div className="flex flex-col items-center gap-2 py-2">
                    <RefreshCw className="w-6 h-6 text-teal-600 dark:text-teal-400 animate-spin" />
                    <p className="text-xs font-extrabold text-teal-700 dark:text-teal-300">
                      Reading & Categorizing Statement...
                    </p>
                  </div>
                ) : (
                  <>
                    <Upload className="w-6 h-6 text-teal-600 dark:text-teal-400 mb-1.5" />
                    <p className="text-xs font-extrabold text-zinc-900 dark:text-white">
                      Tap to Upload CSV, Excel (.xlsx/.xls), or PDF
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                      CSV & Excel work 100% offline • PDF/Screenshots use Gemini AI
                    </p>
                  </>
                )}
                <input
                  type="file"
                  multiple
                  disabled={importParsing}
                  accept=".csv,.xlsx,.xls,.tsv,.txt,.pdf,image/*"
                  onChange={handleStatementFilesSelected}
                  className="hidden"
                />
              </label>

              {importedFileNames.length > 0 && (
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                  Loaded: {importedFileNames.join(', ')}
                </p>
              )}
            </div>

            {importError && (
              <div className="flex items-start gap-2 text-xs text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800/70 px-3 py-2.5 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{importError}</span>
              </div>
            )}

            {/* Step 3: Interactive Preview & Confirm */}
            {parsedPreview.length > 0 && (
              <div className="space-y-3 pt-1">
                <div className="bg-stone-100 dark:bg-zinc-800 rounded-2xl p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-extrabold text-zinc-800 dark:text-zinc-100">
                      Selected: {importSummaryStats.selectedCount} of {parsedPreview.length} rows
                    </span>
                    {importSummaryStats.minDate && (
                      <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300">
                        {importSummaryStats.minDate} → {importSummaryStats.maxDate}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-bold text-emerald-600 dark:text-emerald-400">
                      In: +{formatAmount(importSummaryStats.inc, currencyObj.symbol, currencyCode)}
                    </span>
                    <span className="font-bold text-rose-600 dark:text-rose-400">
                      Out: -{formatAmount(importSummaryStats.exp, currencyObj.symbol, currencyCode)}
                    </span>
                  </div>

                  {importSummaryStats.dupCount > 0 && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 font-semibold">
                      ⚡ {importSummaryStats.dupCount} probable duplicate(s) auto-unchecked so you don't double-count!
                    </p>
                  )}
                </div>

                {/* Scrollable Transaction Preview List */}
                <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                  {parsedPreview.map((row) => (
                    <div
                      key={row.tempId}
                      className={`p-2.5 rounded-xl border text-xs flex items-start gap-2.5 transition ${
                        row.selected
                          ? 'bg-white dark:bg-zinc-900 border-stone-200 dark:border-zinc-700'
                          : 'bg-stone-50 dark:bg-zinc-900/40 border-stone-200/50 dark:border-zinc-800/60 opacity-55'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => togglePreviewRow(row.tempId)}
                        className="mt-0.5 text-teal-600 dark:text-teal-400 shrink-0"
                      >
                        {row.selected ? (
                          <CheckSquare className="w-4 h-4" />
                        ) : (
                          <SquareEmpty className="w-4 h-4 text-zinc-400" />
                        )}
                      </button>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-zinc-900 dark:text-white truncate">
                            {row.category}
                          </span>
                          <span
                            className={`font-extrabold shrink-0 ${
                              row.type === 'income'
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {row.type === 'income' ? '+' : '-'}
                            {formatAmount(row.amount, currencyObj.symbol, currencyCode)}
                          </span>
                        </div>

                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                          {row.description}
                        </p>

                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-[10px] text-zinc-400">{row.date}</span>
                          <button
                            type="button"
                            onClick={() => cyclePreviewRowMode(row.tempId)}
                            title="Tap to switch UPI / Card / Cash"
                            className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-50 dark:bg-teal-950 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800"
                          >
                            {row.paymentMode} ↻
                          </button>
                          {row.isDuplicate && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
                              Duplicate skipped
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleConfirmStatementImport}
                  disabled={importSummaryStats.selectedCount === 0}
                  className="w-full bg-teal-600 hover:bg-teal-500 disabled:opacity-50 text-white font-extrabold text-sm py-3.5 rounded-2xl shadow-md active:scale-[0.99] transition"
                >
                  Import {importSummaryStats.selectedCount} Transactions to {importBankName}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ADD / EDIT TRANSACTION BOTTOM SHEET */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end justify-center">
          <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-t-3xl p-5 max-h-[92vh] overflow-y-auto shadow-2xl space-y-4 border-t border-stone-200 dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-zinc-900 dark:text-white">
                {editingId ? 'Edit Transaction' : 'Add New Entry'}
              </h2>
              <button
                onClick={() => {
                  if (isRecording) stopRecording();
                  setShowFormModal(false);
                }}
                className="p-2 rounded-full bg-stone-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Expense vs Income Switch */}
            <div className="grid grid-cols-2 bg-stone-100 dark:bg-zinc-800 p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setTxType('expense');
                  setCategory(allExpenseCategories[0]);
                  setIsAddingCustomCat(false);
                }}
                className={`py-2 rounded-xl text-xs font-extrabold transition ${
                  txType === 'expense'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                Expense (-)
              </button>
              <button
                type="button"
                onClick={() => {
                  setTxType('income');
                  setCategory(allIncomeCategories[0]);
                  setIsAddingCustomCat(false);
                }}
                className={`py-2 rounded-xl text-xs font-extrabold transition ${
                  txType === 'income'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                Income (+)
              </button>
            </div>

            <form onSubmit={handleSaveTransaction} className="space-y-4">
              {/* Amount & Date */}
              <div className="grid grid-cols-5 gap-3">
                <div className="col-span-3">
                  <label className="block text-[11px] font-extrabold uppercase text-zinc-500 dark:text-zinc-400 mb-1">
                    Amount ({currencyObj.symbol.trim()})
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full bg-stone-50 dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 rounded-2xl px-3.5 py-2.5 text-lg font-black text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-[11px] font-extrabold uppercase text-zinc-500 dark:text-zinc-400 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-stone-50 dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 rounded-2xl px-2.5 py-3 text-xs font-bold text-zinc-800 dark:text-zinc-100"
                  />
                </div>
              </div>

              {/* Bank Account Selector */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-extrabold uppercase text-zinc-500 dark:text-zinc-400 flex items-center gap-1">
                    <Landmark className="w-3 h-3" />
                    <span>Bank Account</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsAddingCustomBank((prev) => !prev)}
                    className="text-[11px] font-bold text-teal-600 dark:text-teal-400"
                  >
                    {isAddingCustomBank ? 'Cancel' : '+ Add Bank'}
                  </button>
                </div>

                {isAddingCustomBank && (
                  <div className="flex items-center gap-2 mb-2 bg-teal-50/70 dark:bg-teal-950/50 p-2 rounded-2xl border border-teal-200 dark:border-teal-800">
                    <input
                      type="text"
                      value={newBankInput}
                      onChange={(e) => setNewBankInput(e.target.value)}
                      placeholder="Type bank name (e.g. Canara Bank)"
                      className="flex-1 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border border-stone-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        createCustomBank(newBankInput, setBankAccount);
                        setNewBankInput('');
                        setIsAddingCustomBank(false);
                      }}
                      className="bg-teal-600 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl"
                    >
                      Add
                    </button>
                  </div>
                )}

                <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {allBankAccounts.map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => setBankAccount(b)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                        bankAccount === b
                          ? 'bg-zinc-900 dark:bg-teal-500 text-white'
                          : 'bg-stone-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>

              {/* Payment Mode (UPI / Card / Cash) */}
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-zinc-500 dark:text-zinc-400 mb-1.5">
                  Payment Method
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {PAYMENT_MODES.map((m) => {
                    const Icon = m.icon;
                    const selected = paymentMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPaymentMode(m.id)}
                        className={`py-2.5 px-3 rounded-2xl border text-xs font-extrabold flex items-center justify-center gap-1.5 transition ${
                          selected
                            ? 'bg-teal-600 dark:bg-teal-500 text-white border-teal-600 dark:border-teal-500 shadow-sm'
                            : 'bg-stone-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border-stone-200 dark:border-zinc-700'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Category + Custom Category Creator */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-extrabold uppercase text-zinc-500 dark:text-zinc-400">
                    Category
                  </label>
                  <button
                    type="button"
                    onClick={() => setIsAddingCustomCat((prev) => !prev)}
                    className="text-[11px] font-bold text-teal-600 dark:text-teal-400 flex items-center gap-1"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>{isAddingCustomCat ? 'Cancel' : '+ Add Custom'}</span>
                  </button>
                </div>

                {isAddingCustomCat && (
                  <div className="flex items-center gap-2 mb-2.5 bg-teal-50/70 dark:bg-teal-950/50 p-2 rounded-2xl border border-teal-200 dark:border-teal-800">
                    <input
                      type="text"
                      value={newCategoryInput}
                      onChange={(e) => setNewCategoryInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleCreateCustomCategory();
                        }
                      }}
                      placeholder="Type custom category name..."
                      autoFocus
                      className="flex-1 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white border border-stone-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500"
                    />
                    <button
                      type="button"
                      onClick={handleCreateCustomCategory}
                      className="bg-teal-600 text-white text-xs font-extrabold px-3 py-1.5 rounded-xl"
                    >
                      Add
                    </button>
                  </div>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {activeCategoryList.map((cat) => {
                    const isCustom = activeCustomList.includes(cat);
                    const isSelected = category === cat;
                    return (
                      <div key={cat} className="inline-flex items-center">
                        <button
                          type="button"
                          onClick={() => setCategory(cat)}
                          className={`px-3 py-1.5 text-xs font-bold transition flex items-center gap-1 ${
                            isCustom ? 'rounded-l-xl' : 'rounded-xl'
                          } ${
                            isSelected
                              ? 'bg-zinc-900 dark:bg-teal-500 text-white'
                              : 'bg-stone-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          {isCustom && <Tag className="w-3 h-3 opacity-75" />}
                          <span>{cat}</span>
                        </button>
                        {isCustom && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCustomCategory(cat)}
                            title="Remove custom category"
                            className={`px-1.5 py-1.5 rounded-r-xl text-xs border-l ${
                              isSelected
                                ? 'bg-zinc-800 dark:bg-teal-600 text-zinc-300 dark:text-white border-zinc-700 dark:border-teal-400'
                                : 'bg-stone-200/70 dark:bg-zinc-700 text-zinc-500 dark:text-zinc-400 border-stone-300 dark:border-zinc-600'
                            }`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    );
                  })}

                  {!isAddingCustomCat && (
                    <button
                      type="button"
                      onClick={() => setIsAddingCustomCat(true)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold border border-dashed border-teal-500/60 text-teal-700 dark:text-teal-300 bg-teal-50/50 dark:bg-teal-950/30 flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Custom</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-[11px] font-extrabold uppercase text-zinc-500 dark:text-zinc-400 mb-1">
                  Description / Notes
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    txType === 'expense'
                      ? 'e.g., Dinner with friends / Electricity bill'
                      : 'e.g., Monthly salary / Freelance payout'
                  }
                  className="w-full bg-stone-50 dark:bg-zinc-800 border border-stone-200 dark:border-zinc-700 rounded-2xl px-3.5 py-2.5 text-xs text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              {/* Optional Audio Reference (Voice Memo) */}
              <div className="bg-stone-50 dark:bg-zinc-800/70 rounded-2xl p-3.5 border border-stone-200 dark:border-zinc-700 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase text-zinc-500 dark:text-zinc-400">
                    Audio Reference (Optional)
                  </span>
                  <span className="text-[10px] text-zinc-400">Max 45s</span>
                </div>

                {isRecording ? (
                  <div className="flex items-center justify-between bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-800 rounded-xl px-3 py-2.5">
                    <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 text-xs font-extrabold">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping" />
                      <span>Recording... {formatDuration(recordingSeconds)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="bg-rose-600 text-white px-3 py-1.5 rounded-lg text-xs font-extrabold flex items-center gap-1"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      Stop
                    </button>
                  </div>
                ) : audioDataUrl ? (
                  <div className="flex items-center justify-between bg-teal-50 dark:bg-teal-950/70 border border-teal-200 dark:border-teal-800 rounded-xl px-3 py-2">
                    <button
                      type="button"
                      onClick={() => togglePlayAudio('form_preview', audioDataUrl)}
                      className="flex items-center gap-2 text-teal-700 dark:text-teal-300 text-xs font-extrabold"
                    >
                      {playingId === 'form_preview' ? (
                        <Pause className="w-4 h-4" />
                      ) : (
                        <Play className="w-4 h-4" />
                      )}
                      <span>
                        {playingId === 'form_preview'
                          ? 'Playing...'
                          : `Voice Memo (${formatDuration(audioDuration)})`}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAudioDataUrl(null);
                        setAudioDuration(0);
                      }}
                      className="text-rose-600 dark:text-rose-400 p-1.5 hover:bg-rose-100 dark:hover:bg-rose-950 rounded-lg"
                      aria-label="Remove voice memo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={startRecording}
                    className="w-full py-2.5 rounded-xl border border-dashed border-stone-300 dark:border-zinc-600 text-zinc-600 dark:text-zinc-300 hover:border-teal-500 text-xs font-bold flex items-center justify-center gap-2"
                  >
                    <Mic className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <span>Tap to Record Voice Note</span>
                  </button>
                )}
              </div>

              {formError && (
                <div className="flex items-center gap-2 text-xs text-rose-600 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 px-3 py-2 rounded-xl">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full bg-teal-600 hover:bg-teal-500 text-white font-extrabold text-sm py-3.5 rounded-2xl shadow-md active:scale-[0.99] transition"
              >
                {editingId ? 'Update Transaction' : 'Save Transaction'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SETTINGS & BACKUP MODAL */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end justify-center">
          <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-t-3xl p-5 max-h-[90vh] overflow-y-auto shadow-2xl space-y-5 border-t border-stone-200 dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold text-zinc-900 dark:text-white flex items-center gap-2">
                <Settings className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                Settings, Currency & Backup
              </h2>
              <button
                onClick={() => setShowSettings(false)}
                className="p-2 rounded-full bg-stone-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Appearance & Currency Row */}
            <div className="bg-stone-50 dark:bg-zinc-800/70 p-4 rounded-2xl border border-stone-200 dark:border-zinc-700 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-extrabold text-zinc-900 dark:text-white">App Theme</h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Light or Dark mode</p>
                </div>
                <div className="flex bg-stone-200/70 dark:bg-zinc-900 p-1 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setTheme('light')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                      theme === 'light'
                        ? 'bg-white text-zinc-900 shadow-sm'
                        : 'text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    Light
                  </button>
                  <button
                    type="button"
                    onClick={() => setTheme('dark')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${
                      theme === 'dark'
                        ? 'bg-zinc-800 text-amber-400 shadow-sm'
                        : 'text-zinc-500'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    Dark
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-stone-200 dark:border-zinc-700">
                <div>
                  <h3 className="text-xs font-extrabold text-zinc-900 dark:text-white">Currency</h3>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Display symbol</p>
                </div>
                <select
                  value={currencyCode}
                  onChange={(e) => handleCurrencyChange(e.target.value)}
                  className="bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 text-xs font-bold px-3 py-2 rounded-xl border border-stone-200 dark:border-zinc-700"
                >
                  {CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Gemini API Key Config */}
            <div className="space-y-2 bg-stone-50 dark:bg-zinc-800/70 p-4 rounded-2xl border border-stone-200 dark:border-zinc-700">
              <label className="text-xs font-extrabold text-zinc-900 dark:text-white flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                Gemini API Key (AI Insights & PDF Statements)
              </label>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Powers AI Financial Insights and PDF/Screenshot bank statement extraction. Get a free key from{' '}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-teal-600 dark:text-teal-400 font-bold underline"
                >
                  Google AI Studio
                </a>
                .
              </p>
              <input
                type="password"
                value={tempApiKey}
                onChange={(e) => setTempApiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-700 text-zinc-900 dark:text-white rounded-xl px-3 py-2.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
              <button
                type="button"
                onClick={handleSaveSettings}
                className="w-full bg-teal-600 text-white text-xs font-extrabold py-2.5 rounded-xl"
              >
                Save API Key
              </button>
              {settingsSavedMsg && (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold text-center pt-1">
                  {settingsSavedMsg}
                </p>
              )}
            </div>

            {/* Offline Data Backup & Restore */}
            <div className="space-y-2.5 bg-stone-50 dark:bg-zinc-800/70 p-4 rounded-2xl border border-stone-200 dark:border-zinc-700">
              <h3 className="text-xs font-extrabold text-zinc-900 dark:text-white">
                Full Device Backup & Restore
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Backs up all transactions, custom banks, custom categories, and voice memos.
              </p>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleBackupJSON}
                  className="bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-extrabold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export JSON
                </button>
                <label className="bg-white dark:bg-zinc-900 border border-stone-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-extrabold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  Restore JSON
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleRestoreJSON}
                    className="hidden"
                  />
                </label>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
