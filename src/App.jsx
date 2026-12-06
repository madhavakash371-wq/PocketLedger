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
  PieChart,
  Home,
  Volume2,
  AlertCircle,
  Key,
  Upload,
  RefreshCw
} from 'lucide-react';
import {
  getAllTransactions,
  saveTransaction,
  deleteTransactionById,
  bulkImportTransactions
} from './db.js';

const CURRENCIES = [
  { code: 'INR', symbol: '₹', label: '₹ INR' },
  { code: 'USD', symbol: '$', label: '$ USD' },
  { code: 'EUR', symbol: '€', label: '€ EUR' },
  { code: 'GBP', symbol: '£', label: '£ GBP' },
  { code: 'AED', symbol: 'AED ', label: 'AED' }
];

const EXPENSE_CATEGORIES = [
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

const INCOME_CATEGORIES = [
  'Salary',
  'Freelance',
  'Business',
  'Investment',
  'Gift / Refund',
  'Other'
];

const PAYMENT_MODES = [
  { id: 'UPI', label: 'UPI', icon: Smartphone, badgeBg: 'bg-violet-100 text-violet-700 border-violet-200', barColor: 'bg-violet-600' },
  { id: 'Card', label: 'Card', icon: CreditCard, badgeBg: 'bg-sky-100 text-sky-700 border-sky-200', barColor: 'bg-sky-600' },
  { id: 'Cash', label: 'Cash', icon: Banknote, badgeBg: 'bg-emerald-100 text-emerald-700 border-emerald-200', barColor: 'bg-emerald-600' }
];

function formatLocalDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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

  // Settings persisted in localStorage
  const [currencyCode, setCurrencyCode] = useState(() => localStorage.getItem('pl_currency') || 'INR');
  const [geminiApiKey, setGeminiApiKey] = useState(() => localStorage.getItem('pl_gemini_key') || '');
  const [showSettings, setShowSettings] = useState(false);
  const [tempApiKey, setTempApiKey] = useState('');
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');

  // Month selector for Home tab
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  // Home filters
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState('All'); // All | expense | income | UPI | Card | Cash

  // Add / Edit Modal state
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [txType, setTxType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [date, setDate] = useState(() => formatLocalDate(new Date()));
  const [description, setDescription] = useState('');
  const [audioDataUrl, setAudioDataUrl] = useState(null);
  const [audioDuration, setAudioDuration] = useState(0);
  const [formError, setFormError] = useState('');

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
    setTimeout(() => setToastMsg(''), 3000);
  };

  // Load initial transactions from IndexedDB
  useEffect(() => {
    getAllTransactions()
      .then((items) => setTransactions(items))
      .catch((err) => console.error('Failed loading DB:', err))
      .finally(() => setLoading(false));
  }, []);

  // Handle Android hardware back button for modals
  useEffect(() => {
    const handlePopState = () => {
      if (isRecording) {
        stopRecording();
      }
      if (showFormModal) {
        setShowFormModal(false);
      } else if (showSettings) {
        setShowSettings(false);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [showFormModal, showSettings, isRecording]);

  const openModalWithHistory = (setter) => {
    window.history.pushState({ modal: true }, '');
    setter(true);
  };

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioPlayerRef.current) {
        audioPlayerRef.current.pause();
      }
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

  // Audio playback helper
  const togglePlayAudio = (id, dataUrl) => {
    if (!dataUrl) return;
    if (playingId === id && audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      setPlayingId(null);
      return;
    }
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
    }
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
      setFormError('Microphone recording is not supported in this browser/webview.');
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
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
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
        if (sec >= 45) {
          stopRecording();
        }
      }, 500);
    } catch (err) {
      console.error(err);
      setFormError('Microphone permission denied. Please allow microphone access in Android Settings.');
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
    setCategory(EXPENSE_CATEGORIES[0]);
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
    setCategory(tx.category || (tx.type === 'expense' ? EXPENSE_CATEGORIES[0] : INCOME_CATEGORIES[0]));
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
      category,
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
      showToast(editingId ? 'Transaction updated' : 'Transaction saved');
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

  // Monthly Navigation
  const shiftMonth = (delta) => {
    setSelectedMonth((prev) => {
      const d = new Date(prev.year, prev.month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  };

  const monthLabel = useMemo(() => {
    const d = new Date(selectedMonth.year, selectedMonth.month, 1);
    return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }, [selectedMonth]);

  const monthlyTransactions = useMemo(() => {
    const prefix = `${selectedMonth.year}-${String(selectedMonth.month + 1).padStart(2, '0')}`;
    return transactions.filter((t) => t.date && t.date.startsWith(prefix));
  }, [transactions, selectedMonth]);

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
    return { income, expense, balance: income - expense, byMode };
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
        if (!matchDesc && !matchCat && !matchMode) return false;
      }
      return true;
    });
  }, [monthlyTransactions, activeFilter, searchQuery]);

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
    } else if (preset === 'last7') {
      const start = new Date(now);
      start.setDate(now.getDate() - 6);
      setStartDate(formatLocalDate(start));
      setEndDate(formatLocalDate(now));
    } else if (preset === 'last90') {
      const start = new Date(now);
      start.setDate(now.getDate() - 89);
      setStartDate(formatLocalDate(start));
      setEndDate(formatLocalDate(now));
    } else if (preset === 'thisYear') {
      setStartDate(formatLocalDate(new Date(now.getFullYear(), 0, 1)));
      setEndDate(formatLocalDate(now));
    }
  };

  const reportTransactions = useMemo(() => {
    return transactions.filter((t) => {
      if (startDate && t.date < startDate) return false;
      if (endDate && t.date > endDate) return false;
      return true;
    });
  }, [transactions, startDate, endDate]);

  const reportSummary = useMemo(() => {
    let income = 0;
    let expense = 0;
    const modeTotals = { UPI: 0, Card: 0, Cash: 0 };
    const modeCounts = { UPI: 0, Card: 0, Cash: 0 };
    const categoryTotals = {};

    for (const t of reportTransactions) {
      if (t.type === 'income') {
        income += t.amount;
      } else {
        expense += t.amount;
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

    const savingsRate = income > 0 ? Math.round(((income - expense) / income) * 100) : 0;

    return {
      income,
      expense,
      net: income - expense,
      savingsRate,
      modeTotals,
      modeCounts,
      sortedCategories,
      count: reportTransactions.length
    };
  }, [reportTransactions]);

  // Export CSV (supports Android Share Sheet + Browser Download)
  const handleExportCSV = async () => {
    if (reportTransactions.length === 0) {
      showToast('No transactions in selected period');
      return;
    }
    const headers = ['Date', 'Type', 'Category', 'Payment Mode', 'Amount', 'Currency', 'Description', 'Has Audio Note'];
    const rows = reportTransactions.map((t) => [
      t.date,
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
    } catch (err) {
      // User cancelled share or WebView fallback needed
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

  // Full JSON Backup & Restore
  const handleBackupJSON = async () => {
    const payload = JSON.stringify({
      exportedAt: new Date().toISOString(),
      currencyCode,
      transactions
    });
    const filename = `PocketLedger_Backup_${formatLocalDate(new Date())}.json`;
    try {
      const file = new File([payload], filename, { type: 'application/json' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: 'PocketLedger Backup', files: [file] });
        return;
      }
    } catch (e) {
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
        await bulkImportTransactions(list);
        const updated = await getAllTransactions();
        setTransactions(updated);
        showToast(`Restored ${list.length} transactions!`);
      } catch (err) {
        alert('Invalid backup JSON file.');
      }
    };
    reader.readAsText(file);
  };

  // Built-in Smart Local Insights fallback + Gemini AI Advisor
  const buildLocalFallbackInsights = () => {
    if (reportTransactions.length === 0) {
      return 'Add some expenses or incomes in this date range to generate personalized insights.';
    }
    const topCat = reportSummary.sortedCategories[0];
    const topMode = Object.entries(reportSummary.modeTotals).sort((a, b) => b[1] - a[1])[0];
    const lines = [
      `📊 Period Overview (${startDate} to ${endDate}):`,
      `• Total Income: ${formatAmount(reportSummary.income, currencyObj.symbol, currencyCode)} | Total Spent: ${formatAmount(reportSummary.expense, currencyObj.symbol, currencyCode)}`,
      `• Net Cashflow: ${formatAmount(reportSummary.net, currencyObj.symbol, currencyCode)} (${reportSummary.savingsRate}% savings rate)`,
      topCat
        ? `• Top Expense Category: ${topCat.category} accounts for ${topCat.pct}% (${formatAmount(topCat.amount, currencyObj.symbol, currencyCode)}) of your spending.`
        : '',
      topMode && topMode[1] > 0
        ? `• Dominant Payment Method: ${topMode[0]} (${formatAmount(topMode[1], currencyObj.symbol, currencyCode)} across ${reportSummary.modeCounts[topMode[0]]} transactions).`
        : '',
      reportSummary.modeTotals.UPI > reportSummary.expense * 0.65
        ? `💡 UPI Habit Tip: Over 65% of your spending goes through UPI micro-payments. Setting a daily UPI cap can effortlessly trim impulse spends by 10–15%.`
        : `💡 Tip: Add your free Gemini API key in Settings (⚙️) for deep AI-powered analysis of your descriptions and custom financial questions!`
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
      const sampleTx = reportTransactions.slice(0, 60).map((t) => ({
        date: t.date,
        type: t.type,
        amount: t.amount,
        mode: t.paymentMode,
        category: t.category,
        note: t.description || ''
      }));

      const prompt = `You are a sharp, encouraging personal financial advisor analyzing a user's finances from ${startDate} to ${endDate} in currency ${currencyCode} (${currencyObj.symbol}).

Summary Metrics:
- Total Income: ${reportSummary.income}
- Total Expense: ${reportSummary.expense}
- Net Balance: ${reportSummary.net} (Savings Rate: ${reportSummary.savingsRate}%)
- Expense by Payment Mode: UPI=${reportSummary.modeTotals.UPI}, Card=${reportSummary.modeTotals.Card}, Cash=${reportSummary.modeTotals.Cash}
- Category Breakdown: ${JSON.stringify(reportSummary.sortedCategories)}
- Recent Transactions (up to 60): ${JSON.stringify(sampleTx)}
${aiQuestion.trim() ? `\nUser's Specific Question: "${aiQuestion.trim()}"` : ''}

Provide concise, mobile-friendly financial insights using clear bullet points and emojis (no markdown tables):
1. Cashflow & Savings Health check
2. Payment Mode Habits (UPI vs Card vs Cash patterns & micro-spending observations)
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

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex flex-col max-w-md mx-auto shadow-xl relative pb-24">
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2">
          <Check className="w-3.5 h-3.5 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top App Bar */}
      <header className="bg-slate-900 text-white px-4 pt-5 pb-4 sticky top-0 z-30 shadow-md">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-500 flex items-center justify-center shadow-inner">
              <Wallet className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight leading-none">PocketLedger</h1>
              <p className="text-[11px] text-slate-400 mt-0.5">Personal Finance & AI</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={currencyCode}
              onChange={(e) => handleCurrencyChange(e.target.value)}
              aria-label="Select Currency"
              className="bg-slate-800 text-slate-100 text-xs font-semibold px-2.5 py-1.5 rounded-lg border border-slate-700 focus:outline-none"
            >
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>

            <button
              onClick={() => {
                setTempApiKey(geminiApiKey);
                openModalWithHistory(setShowSettings);
              }}
              className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 active:scale-95 transition"
              aria-label="Open Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      {activeTab === 'home' ? (
        <main className="flex-1 px-4 pt-4 space-y-4">
          {/* Month Selector */}
          <div className="flex items-center justify-between bg-white rounded-2xl px-3 py-2 shadow-sm border border-slate-200/70">
            <button
              onClick={() => shiftMonth(-1)}
              className="p-2 rounded-xl hover:bg-slate-100 active:bg-slate-200 transition"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-5 h-5 text-slate-700" />
            </button>
            <div className="flex items-center gap-2 font-semibold text-sm text-slate-800">
              <Calendar className="w-4 h-4 text-indigo-600" />
              <span>{monthLabel}</span>
            </div>
            <button
              onClick={() => shiftMonth(1)}
              className="p-2 rounded-xl hover:bg-slate-100 active:bg-slate-200 transition"
              aria-label="Next month"
            >
              <ChevronRight className="w-5 h-5 text-slate-700" />
            </button>
          </div>

          {/* Monthly Balance Card */}
          <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-5 shadow-lg">
            <p className="text-xs uppercase tracking-wider text-indigo-200/80 font-medium">
              Net Monthly Balance
            </p>
            <h2 className="text-3xl font-extrabold tracking-tight mt-1">
              {monthlyStats.balance < 0 ? '-' : ''}
              {formatAmount(Math.abs(monthlyStats.balance), currencyObj.symbol, currencyCode)}
            </h2>

            <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-white/10">
              <div className="bg-white/5 rounded-2xl p-3 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/20 flex items-center justify-center shrink-0">
                  <ArrowDownLeft className="w-4 h-4 text-emerald-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-300">Income</p>
                  <p className="text-sm font-bold text-emerald-300 truncate">
                    {formatAmount(monthlyStats.income, currencyObj.symbol, currencyCode)}
                  </p>
                </div>
              </div>

              <div className="bg-white/5 rounded-2xl p-3 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-500/20 flex items-center justify-center shrink-0">
                  <ArrowUpRight className="w-4 h-4 text-rose-400" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-300">Expenses</p>
                  <p className="text-sm font-bold text-rose-300 truncate">
                    {formatAmount(monthlyStats.expense, currencyObj.symbol, currencyCode)}
                  </p>
                </div>
              </div>
            </div>

            {/* Payment Mode Mini Pills */}
            <div className="grid grid-cols-3 gap-2 mt-3">
              {PAYMENT_MODES.map((m) => (
                <div
                  key={m.id}
                  className="bg-white/5 rounded-xl px-2.5 py-1.5 flex flex-col items-center text-center"
                >
                  <span className="text-[10px] text-slate-300 font-medium">{m.label} Spent</span>
                  <span className="text-xs font-semibold text-white mt-0.5 truncate w-full">
                    {formatAmount(monthlyStats.byMode[m.id] || 0, currencyObj.symbol, currencyCode)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Search & Filter Chips */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search description, category, UPI..."
                className="w-full bg-white rounded-2xl pl-10 pr-9 py-2.5 text-sm border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {[
                { id: 'All', label: 'All' },
                { id: 'expense', label: 'Expenses' },
                { id: 'income', label: 'Incomes' },
                { id: 'UPI', label: 'UPI' },
                { id: 'Card', label: 'Card' },
                { id: 'Cash', label: 'Cash' }
              ].map((chip) => (
                <button
                  key={chip.id}
                  onClick={() => setActiveFilter(chip.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                    activeFilter === chip.id
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-white text-slate-600 border border-slate-200'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          {/* Transactions Feed */}
          <div className="space-y-2.5 pb-4">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Transactions ({filteredHomeTransactions.length})
              </h3>
            </div>

            {loading ? (
              <div className="text-center py-10 text-sm text-slate-400">Loading ledger...</div>
            ) : filteredHomeTransactions.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 text-center border border-slate-200/70">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center mx-auto mb-3">
                  <Wallet className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-slate-700">No entries found</p>
                <p className="text-xs text-slate-500 mt-1">
                  Tap the <span className="font-bold text-indigo-600">+</span> button below to log an expense or income with UPI, Card, or Cash.
                </p>
              </div>
            ) : (
              filteredHomeTransactions.map((tx) => {
                const modeMeta =
                  PAYMENT_MODES.find((m) => m.id === tx.paymentMode) || PAYMENT_MODES[0];
                const ModeIcon = modeMeta.icon;
                const isPlaying = playingId === tx.id;

                return (
                  <div
                    key={tx.id}
                    className="bg-white rounded-2xl p-3.5 shadow-sm border border-slate-200/70 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <div
                          className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 mt-0.5 ${
                            tx.type === 'income'
                              ? 'bg-emerald-50 text-emerald-600'
                              : 'bg-rose-50 text-rose-600'
                          }`}
                        >
                          {tx.type === 'income' ? (
                            <ArrowDownLeft className="w-5 h-5" />
                          ) : (
                            <ArrowUpRight className="w-5 h-5" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-slate-800 truncate">
                              {tx.category}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${modeMeta.badgeBg}`}
                            >
                              <ModeIcon className="w-3 h-3" />
                              {modeMeta.label}
                            </span>
                          </div>

                          {tx.description ? (
                            <p className="text-xs text-slate-600 mt-1 break-words leading-relaxed">
                              {tx.description}
                            </p>
                          ) : (
                            <p className="text-[11px] italic text-slate-400 mt-0.5">No description</p>
                          )}

                          <p className="text-[11px] text-slate-400 mt-1">{tx.date}</p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <p
                          className={`text-sm font-extrabold ${
                            tx.type === 'income' ? 'text-emerald-600' : 'text-slate-900'
                          }`}
                        >
                          {tx.type === 'income' ? '+' : '-'}
                          {formatAmount(tx.amount, currencyObj.symbol, currencyCode)}
                        </p>

                        <div className="flex items-center justify-end gap-1 mt-2">
                          <button
                            onClick={() => handleOpenEdit(tx)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50"
                            aria-label="Edit transaction"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteTransaction(tx.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            aria-label="Delete transaction"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Inline Audio Reference Player */}
                    {tx.audioDataUrl && (
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                        <button
                          onClick={() => togglePlayAudio(tx.id, tx.audioDataUrl)}
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                            isPlaying
                              ? 'bg-indigo-600 text-white'
                              : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'
                          }`}
                        >
                          {isPlaying ? (
                            <Pause className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3.5 h-3.5" />
                          )}
                          <span>{isPlaying ? 'Playing Voice Note...' : 'Play Voice Reference'}</span>
                          <span className="opacity-75">({formatDuration(tx.audioDuration)})</span>
                        </button>
                        <Volume2 className="w-4 h-4 text-slate-300" />
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </main>
      ) : (
        /* REPORTS & AI INSIGHTS TAB */
        <main className="flex-1 px-4 pt-4 space-y-4 pb-6">
          {/* Date Period Selector */}
          <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200/70 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-600" />
                Select Report Period
              </h2>
              <span className="text-[11px] font-semibold text-slate-500">
                {reportSummary.count} entries
              </span>
            </div>

            <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
              {[
                { id: 'thisMonth', label: 'This Month' },
                { id: 'lastMonth', label: 'Last Month' },
                { id: 'last7', label: 'Last 7 Days' },
                { id: 'last90', label: 'Last 3 Months' },
                { id: 'thisYear', label: 'This Year' }
              ].map((p) => (
                <button
                  key={p.id}
                  onClick={() => applyPreset(p.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition ${
                    reportRangePreset === p.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">From Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setReportRangePreset('custom');
                    setStartDate(e.target.value);
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">To Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setReportRangePreset('custom');
                    setEndDate(e.target.value);
                  }}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium"
                />
              </div>
            </div>

            <button
              onClick={handleExportCSV}
              className="w-full mt-1 bg-slate-900 text-white rounded-2xl py-2.5 px-4 text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition"
            >
              <Share2 className="w-4 h-4 text-indigo-400" />
              <span>Share / Download CSV Report</span>
            </button>
          </div>

          {/* Period Totals Summary */}
          <div className="grid grid-cols-3 gap-2.5">
            <div className="bg-white rounded-2xl p-3 border border-slate-200/70 shadow-sm">
              <p className="text-[11px] text-slate-500 font-medium">Income</p>
              <p className="text-sm font-extrabold text-emerald-600 mt-1 truncate">
                {formatAmount(reportSummary.income, currencyObj.symbol, currencyCode)}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-3 border border-slate-200/70 shadow-sm">
              <p className="text-[11px] text-slate-500 font-medium">Expenses</p>
              <p className="text-sm font-extrabold text-rose-600 mt-1 truncate">
                {formatAmount(reportSummary.expense, currencyObj.symbol, currencyCode)}
              </p>
            </div>
            <div className="bg-white rounded-2xl p-3 border border-slate-200/70 shadow-sm">
              <p className="text-[11px] text-slate-500 font-medium">Savings</p>
              <p
                className={`text-sm font-extrabold mt-1 truncate ${
                  reportSummary.net >= 0 ? 'text-indigo-600' : 'text-rose-600'
                }`}
              >
                {reportSummary.savingsRate}%
              </p>
            </div>
          </div>

          {/* Gemini AI Financial Insights Card */}
          <div className="bg-gradient-to-br from-indigo-950 via-slate-900 to-violet-950 text-white rounded-3xl p-4 shadow-lg space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-indigo-500/30 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-amber-300" />
                </div>
                <div>
                  <h3 className="text-sm font-bold">AI Financial Insights</h3>
                  <p className="text-[11px] text-indigo-200/80">
                    {geminiApiKey ? 'Powered by Gemini AI' : 'Smart Analyzer (Add Gemini key in ⚙️ for deep AI)'}
                  </p>
                </div>
              </div>
              {!geminiApiKey && (
                <button
                  onClick={() => {
                    setTempApiKey(geminiApiKey);
                    openModalWithHistory(setShowSettings);
                  }}
                  className="text-[11px] bg-white/10 hover:bg-white/20 px-2.5 py-1 rounded-lg font-semibold text-amber-300"
                >
                  Add Key
                </button>
              )}
            </div>

            <input
              type="text"
              value={aiQuestion}
              onChange={(e) => setAiQuestion(e.target.value)}
              placeholder="Optional: Ask AI e.g. 'How can I cut food spend?'"
              className="w-full bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-indigo-400"
            />

            <button
              onClick={generateAIInsights}
              disabled={aiLoading}
              className="w-full bg-indigo-500 hover:bg-indigo-400 disabled:opacity-60 text-white font-bold text-xs py-2.5 rounded-xl flex items-center justify-center gap-2 shadow-md active:scale-[0.99] transition"
            >
              {aiLoading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Analyzing Your Finances...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-amber-200" />
                  <span>Generate Financial Insights</span>
                </>
              )}
            </button>

            {aiError && (
              <p className="text-[11px] text-amber-300 bg-amber-500/10 border border-amber-400/20 rounded-xl px-3 py-2">
                {aiError}
              </p>
            )}

            {aiInsight && (
              <div className="bg-white/10 rounded-2xl p-3.5 text-xs leading-relaxed whitespace-pre-line text-slate-100 border border-white/10">
                {aiInsight}
              </div>
            )}
          </div>

          {/* Payment Method Breakdown */}
          <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200/70 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Expenses by Payment Mode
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
                    <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                      <Icon className="w-3.5 h-3.5 text-slate-500" />
                      {m.label}
                      <span className="text-[11px] text-slate-400 font-normal">({count} txns)</span>
                    </span>
                    <span className="font-bold text-slate-900">
                      {formatAmount(amt, currencyObj.symbol, currencyCode)} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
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
          <div className="bg-white rounded-3xl p-4 shadow-sm border border-slate-200/70 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Top Expense Categories
            </h3>
            {reportSummary.sortedCategories.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">No expenses recorded in this period.</p>
            ) : (
              reportSummary.sortedCategories.map((item) => (
                <div key={item.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">{item.category}</span>
                    <span className="font-bold text-slate-900">
                      {formatAmount(item.amount, currencyObj.symbol, currencyCode)} ({item.pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full"
                      style={{ width: `${item.pct}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </main>
      )}

      {/* Bottom Navigation Bar with Center FAB */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white border-t border-slate-200 px-6 py-2 flex items-center justify-between z-30 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]">
        <button
          onClick={() => setActiveTab('home')}
          className={`flex flex-col items-center gap-1 py-1 px-4 rounded-xl transition ${
            activeTab === 'home' ? 'text-indigo-600 font-bold' : 'text-slate-400 font-medium'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[11px]">Ledger</span>
        </button>

        <button
          onClick={handleOpenAdd}
          className="-mt-7 w-14 h-14 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/30 flex items-center justify-center active:scale-95 transition"
          aria-label="Add Transaction"
        >
          <Plus className="w-7 h-7" />
        </button>

        <button
          onClick={() => setActiveTab('reports')}
          className={`flex flex-col items-center gap-1 py-1 px-4 rounded-xl transition ${
            activeTab === 'reports' ? 'text-indigo-600 font-bold' : 'text-slate-400 font-medium'
          }`}
        >
          <PieChart className="w-5 h-5" />
          <span className="text-[11px]">Reports & AI</span>
        </button>
      </nav>

      {/* ADD / EDIT TRANSACTION MODAL */}
      {showFormModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end justify-center">
          <div className="bg-white w-full max-w-md rounded-t-3xl p-5 max-h-[92vh] overflow-y-auto shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {editingId ? 'Edit Transaction' : 'New Transaction'}
              </h2>
              <button
                onClick={() => {
                  if (isRecording) stopRecording();
                  setShowFormModal(false);
                }}
                className="p-2 rounded-full bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Expense vs Income Switch */}
            <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setTxType('expense');
                  setCategory(EXPENSE_CATEGORIES[0]);
                }}
                className={`py-2 rounded-xl text-xs font-bold transition ${
                  txType === 'expense'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Expense
              </button>
              <button
                type="button"
                onClick={() => {
                  setTxType('income');
                  setCategory(INCOME_CATEGORIES[0]);
                }}
                className={`py-2 rounded-xl text-xs font-bold transition ${
                  txType === 'income'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Income
              </button>
            </div>

            <form onSubmit={handleSaveTransaction} className="space-y-4">
              {/* Amount & Date */}
              <div className="grid grid-cols-5 gap-3">
                <div className="col-span-3">
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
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
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-lg font-extrabold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="col-span-2">
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Date
                  </label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-2.5 py-3 text-xs font-semibold text-slate-800"
                  />
                </div>
              </div>

              {/* Payment Mode (UPI / Card / Cash) */}
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1.5">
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
                        className={`py-2.5 px-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                          selected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Category */}
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1.5">
                  Category
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {(txType === 'expense' ? EXPENSE_CATEGORIES : INCOME_CATEGORIES).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                        category === cat
                          ? 'bg-slate-900 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                  Description / Notes
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    txType === 'expense'
                      ? 'e.g., Paid electricity bill & groceries via GPay'
                      : 'e.g., Monthly salary credited / client invoice'
                  }
                  className="w-full bg-slate-50 border border-slate-200 rounded-2xl px-3.5 py-2.5 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Optional Audio Reference (Voice Memo) */}
              <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase text-slate-500">
                    Audio Reference (Optional)
                  </span>
                  <span className="text-[10px] text-slate-400">Max 45s</span>
                </div>

                {isRecording ? (
                  <div className="flex items-center justify-between bg-rose-50 border border-rose-200 rounded-xl px-3 py-2.5">
                    <div className="flex items-center gap-2 text-rose-700 text-xs font-bold">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping" />
                      <span>Recording... {formatDuration(recordingSeconds)}</span>
                    </div>
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="bg-rose-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      Stop
                    </button>
                  </div>
                ) : audioDataUrl ? (
                  <div className="flex items-center justify-between bg-indigo-50 border border-indigo-200 rounded-xl px-3 py-2">
                    <button
                      type="button"
                      onClick={() => togglePlayAudio('form_preview', audioDataUrl)}
                      className="flex items-center gap-2 text-indigo-700 text-xs font-bold"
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
                      className="text-rose-600 p-1.5 hover:bg-rose-100 rounded-lg"
                      aria-label="Remove voice memo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={startRecording}
                    className="w-full py-2.5 rounded-xl border border-dashed border-slate-300 text-slate-600 hover:border-indigo-400 hover:text-indigo-600 text-xs font-semibold flex items-center justify-center gap-2"
                  >
                    <Mic className="w-4 h-4 text-indigo-600" />
                    <span>Tap to Record Voice Note</span>
                  </button>
                )}
              </div>

              {formError && (
                <div className="flex items-center gap-2 text-xs text-rose-600 bg-rose-50 px-3 py-2 rounded-xl">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="submit"
                className="w-full bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm py-3.5 rounded-2xl shadow-md active:scale-[0.99] transition"
              >
                {editingId ? 'Update Transaction' : 'Save Transaction'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SETTINGS & BACKUP MODAL */}
      {showSettings && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-end justify-center">
          <div className="bg-white w-full max-w-md rounded-t-3xl p-5 max-h-[90vh] overflow-y-auto shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Settings className="w-4 h-4 text-indigo-600" />
                App Settings & Backup
              </h2>
              <button
                onClick={() => setShowSettings(false)}
                className="p-2 rounded-full bg-slate-100 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Gemini API Key Config */}
            <div className="space-y-2 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-indigo-600" />
                Gemini API Key (For AI Financial Insights)
              </label>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Get a free key from{' '}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noreferrer"
                  className="text-indigo-600 font-semibold underline"
                >
                  Google AI Studio
                </a>
                . Stored privately on your phone only.
              </p>
              <input
                type="password"
                value={tempApiKey}
                onChange={(e) => setTempApiKey(e.target.value)}
                placeholder="AIzaSy..."
                className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2.5 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <button
                type="button"
                onClick={handleSaveSettings}
                className="w-full bg-indigo-600 text-white text-xs font-bold py-2.5 rounded-xl"
              >
                Save API Key
              </button>
              {settingsSavedMsg && (
                <p className="text-xs text-emerald-600 font-semibold text-center pt-1">
                  {settingsSavedMsg}
                </p>
              )}
            </div>

            {/* Offline Data Backup & Restore */}
            <div className="space-y-2.5 bg-slate-50 p-4 rounded-2xl border border-slate-200">
              <h3 className="text-xs font-bold text-slate-800">Offline Phone Storage Backup</h3>
              <p className="text-[11px] text-slate-500">
                All expenses, incomes, and voice notes are stored offline on your phone. Export a backup anytime when switching devices.
              </p>
              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleBackupJSON}
                  className="bg-slate-900 text-white text-xs font-bold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Backup
                </button>
                <label className="bg-white border border-slate-300 text-slate-700 text-xs font-bold py-2.5 px-3 rounded-xl flex items-center justify-center gap-1.5 cursor-pointer">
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
