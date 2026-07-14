'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  DollarSign,
  LineChart,
  Percent,
  Shield,
  Zap,
  Lock,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Check,
  Activity,
  Cpu,
  Layers,
  Globe,
  Users,
  Award,
  Plus,
  Minus,
  RefreshCw,
  Play,
  ArrowUpRight,
  Sparkles,
  Search,
  Bell,
  Eye,
  EyeOff,
  User,
  ExternalLink,
  ChevronRight
} from 'lucide-react';

// Define TS Interfaces for clean typing
interface CoinData {
  symbol: string;
  name: string;
  price: number;
  change24h: number;
  volume24h: string;
  basePrice: number; // for seeding consistent data
  color: string;
}

interface Candle {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
}

interface OrderItem {
  price: number;
  size: number;
  total: number;
}

interface Trade {
  id: string;
  time: string;
  price: number;
  size: number;
  type: 'BUY' | 'SELL';
}

interface Position {
  id: string;
  symbol: string;
  type: 'BUY' | 'SELL';
  entryPrice: number;
  size: number;
  currentPrice: number;
  pnl: number;
  pnlPercent: number;
}

interface Notification {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

// Dimensions of SVG canvas coordinate space
const svgWidth = 800;
const svgHeight = 320;
const chartPadding = { left: 20, right: 75, top: 25, bottom: 35 };

export default function HomePage() {
  // --- STATE ---
  
  // Active Coin and Timeframe
  const [selectedCoin, setSelectedCoin] = useState<string>('BTC');
  const [selectedInterval, setSelectedInterval] = useState<string>('1D');
  
  // ID counter reference for pure/safe ID generation
  const idCounter = useRef<number>(0);
  
  // Wallet state
  const [balanceVisible, setBalanceVisible] = useState<boolean>(true);
  const [wallet, setWallet] = useState({
    USDT: 125430.22,
    BTC: 1.45,
    ETH: 8.24,
    SOL: 34.12
  });

  // Live coin pricing state
  const [coins, setCoins] = useState<Record<string, CoinData>>({
    BTC: { symbol: 'BTC', name: 'Bitcoin', price: 64250.00, change24h: 4.82, volume24h: '28.4B', basePrice: 64250.00, color: '#00E5C3' },
    ETH: { symbol: 'ETH', name: 'Ethereum', price: 3420.50, change24h: 3.15, volume24h: '16.1B', basePrice: 3420.50, color: '#00B8FF' },
    SOL: { symbol: 'SOL', name: 'Solana', price: 142.75, change24h: 8.94, volume24h: '4.8B', basePrice: 142.75, color: '#00FFB2' },
    BNB: { symbol: 'BNB', name: 'BNB Chain', price: 585.30, change24h: -0.42, volume24h: '1.2B', basePrice: 585.30, color: '#F3BA2F' }
  });

  // Pricing flash indicators
  const [priceFlash, setPriceFlash] = useState<Record<string, 'up' | 'down' | null>>({
    BTC: null, ETH: null, SOL: null, BNB: null
  });

  // Trading Input State
  const [tradeType, setTradeType] = useState<'BUY' | 'SELL'>('BUY');
  const [orderType, setOrderType] = useState<'LIMIT' | 'MARKET'>('MARKET');
  const [limitPriceInput, setLimitPriceInput] = useState<string>('');
  const [amountInput, setAmountInput] = useState<string>('');
  const [activePositions, setActivePositions] = useState<Position[]>([
    { id: 'pos-1', symbol: 'BTC', type: 'BUY', entryPrice: 63800.00, size: 0.25, currentPrice: 64250.00, pnl: 112.50, pnlPercent: 0.70 },
    { id: 'pos-2', symbol: 'SOL', type: 'BUY', entryPrice: 135.50, size: 12.0, currentPrice: 142.75, pnl: 87.00, pnlPercent: 5.35 }
  ]);

  // Seeded Historical Candles (20 elements per pair)
  const [historicalCandles, setHistoricalCandles] = useState<Record<string, Candle[]>>({});
  
  // Order Book Bids and Asks
  const [orderBook, setOrderBook] = useState<{ bids: OrderItem[], asks: OrderItem[] }>({ bids: [], asks: [] });
  
  // Recent Trades Feed
  const [recentTrades, setRecentTrades] = useState<Trade[]>([]);

  // Interactive UI items
  const [activeFaq, setActiveFaq] = useState<number | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [mockPing, setMockPing] = useState<number>(14);
  const [activeBlockchain, setActiveBlockchain] = useState<string>('Solana');
  const [testimonialIndex, setTestimonialIndex] = useState<number>(0);
  
  // Navigation active tab
  const [activeNav, setActiveNav] = useState<string>('home');

  // Chart Crosshair & Interactive Hover State
  const [chartHoverIndex, setChartHoverIndex] = useState<number | null>(null);
  const chartContainerRef = useRef<HTMLDivElement>(null);

  // --- MOCK DATA SEEDERS ---

  // Generate historical candles based on coin base price
  const generateCandles = (base: number, volatility = 0.015, length = 22): Candle[] => {
    let prevClose = base * 0.95;
    const items: Candle[] = [];
    const date = new Date();
    
    for (let i = length; i >= 0; i--) {
      const d = new Date(date.getTime() - i * 24 * 60 * 60 * 1000);
      const open = prevClose;
      const change = (Math.random() - 0.48) * 2 * volatility * open;
      const close = open + change;
      const high = Math.max(open, close) + Math.random() * volatility * 0.5 * open;
      const low = Math.min(open, close) - Math.random() * volatility * 0.5 * open;
      
      items.push({
        time: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        open,
        high,
        low,
        close
      });
      prevClose = close;
    }
    return items;
  };

  // Regenerate/refresh order book around current coin price
  const generateOrderBook = useCallback((midPrice: number) => {
    const bids: OrderItem[] = [];
    const asks: OrderItem[] = [];
    let bidAccum = 0;
    let askAccum = 0;

    for (let i = 0; i < 8; i++) {
      const bidPrice = midPrice * (1 - (i + 1) * 0.0005) - (Math.random() * 0.05);
      const bidSize = parseFloat((Math.random() * 1.5 + 0.1).toFixed(3));
      bidAccum += bidSize;
      bids.push({ price: bidPrice, size: bidSize, total: bidAccum });

      const askPrice = midPrice * (1 + (i + 1) * 0.0005) + (Math.random() * 0.05);
      const askSize = parseFloat((Math.random() * 1.5 + 0.1).toFixed(3));
      askAccum += askSize;
      asks.push({ price: askPrice, size: askSize, total: askAccum });
    }
    setOrderBook({ bids, asks: asks.reverse() }); // asks sorted high-to-low so they visually sit above bids
  }, []);

  // Seed data on mount
  useEffect(() => {
    // Generate static-ish candle series for each token
    const seedCandles: Record<string, Candle[]> = {};
    Object.keys(coins).forEach((sym) => {
      seedCandles[sym] = generateCandles(coins[sym].basePrice, sym === 'SOL' ? 0.03 : 0.012);
    });

    // Initial Recent Trades Seed
    const initialTrades: Trade[] = [];
    const now = new Date();
    for (let i = 0; i < 12; i++) {
      const isBuy = Math.random() > 0.5;
      const tradeTime = new Date(now.getTime() - i * 4000);
      initialTrades.push({
        id: `t-${i}-${Math.random().toString(36).substr(2, 5)}`,
        time: tradeTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        price: 64250.00 * (1 + (Math.random() - 0.5) * 0.002),
        size: parseFloat((Math.random() * 2 + 0.01).toFixed(4)),
        type: isBuy ? 'BUY' : 'SELL'
      });
    }

    requestAnimationFrame(() => {
      setHistoricalCandles(seedCandles);
      generateOrderBook(64250.00);
      setRecentTrades(initialTrades);
    });
  }, [coins, generateOrderBook]);

  // Update limit price input automatically when coin or price changes
  useEffect(() => {
    const activePrice = coins[selectedCoin]?.price || 0;
    requestAnimationFrame(() => {
      setLimitPriceInput(activePrice.toFixed(2));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCoin]);

  // --- LIVE TICKS & UPDATES LOOP ---
  useEffect(() => {
    const interval = setInterval(() => {
      // 1. Choose a random coin to tick
      const coinKeys = Object.keys(coins);
      const targetSym = coinKeys[Math.floor(Math.random() * coinKeys.length)];
      const currentCoin = coins[targetSym];
      
      const volatility = targetSym === 'SOL' ? 0.004 : 0.0015;
      const changePercent = (Math.random() - 0.49) * 2 * volatility; // slight upward drift
      const priceDelta = currentCoin.price * changePercent;
      const newPrice = Math.max(0.1, currentCoin.price + priceDelta);
      
      const direction = priceDelta >= 0 ? 'up' : 'down';
      
      // Update coins
      setCoins(prev => ({
        ...prev,
        [targetSym]: {
          ...prev[targetSym],
          price: newPrice,
          change24h: prev[targetSym].change24h + (changePercent * 100) * 0.1 // incremental change
        }
      }));

      // Trigger price flash indicator
      setPriceFlash(prev => ({ ...prev, [targetSym]: direction }));
      setTimeout(() => {
        setPriceFlash(prev => ({ ...prev, [targetSym]: null }));
      }, 500);

      // 2. If the ticked coin is the active one, update Order Book, Candlesticks, and Recent Trades
      if (targetSym === selectedCoin) {
        // Regenerate live order book tick slightly
        generateOrderBook(newPrice);

        // Update active candlesticks series: modify the *last* candle
        setHistoricalCandles(prev => {
          if (!prev[targetSym] || prev[targetSym].length === 0) return prev;
          const series = [...prev[targetSym]];
          const lastIndex = series.length - 1;
          const lastCandle = { ...series[lastIndex] };
          
          lastCandle.close = newPrice;
          if (newPrice > lastCandle.high) lastCandle.high = newPrice;
          if (newPrice < lastCandle.low) lastCandle.low = newPrice;
          
          series[lastIndex] = lastCandle;
          return { ...prev, [targetSym]: series };
        });

        // Append to Recent Trades
        const now = new Date();
        const tradeTypeChance = Math.random() > 0.45 ? 'BUY' : 'SELL';
        const newTrade: Trade = {
          id: `t-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
          time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          price: newPrice,
          size: parseFloat((Math.random() * 0.8 + 0.005).toFixed(4)),
          type: tradeTypeChance
        };

        setRecentTrades(prev => [newTrade, ...prev.slice(0, 11)]);
      }

      // 3. Update P&L on active simulated positions
      setActivePositions(prev =>
        prev.map(pos => {
          const coinPrice = coins[pos.symbol]?.price || pos.entryPrice;
          const priceDiff = pos.type === 'BUY' ? (coinPrice - pos.entryPrice) : (pos.entryPrice - coinPrice);
          const pnlValue = priceDiff * pos.size;
          const pnlPercentValue = (priceDiff / pos.entryPrice) * 100;
          return {
            ...pos,
            currentPrice: coinPrice,
            pnl: pnlValue,
            pnlPercent: pnlPercentValue
          };
        })
      );

      // 4. Tick connection latency slightly
      setMockPing(p => Math.max(8, Math.min(28, p + (Math.random() > 0.5 ? 1 : -1))));

    }, 2500);

    return () => clearInterval(interval);
  }, [coins, selectedCoin, generateOrderBook]);

  // Testimonial auto-rotate
  useEffect(() => {
    const timer = setInterval(() => {
      setTestimonialIndex(prev => (prev + 1) % 3);
    }, 8000);
    return () => clearInterval(timer);
  }, []);

  // Helper to add toast notification
  const addNotification = (type: 'success' | 'error' | 'info', message: string) => {
    idCounter.current += 1;
    const id = `noti-${idCounter.current}`;
    setNotifications(prev => [...prev, { id, type, message }]);
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== id));
    }, 5000);
  };

  // --- ACTIONS ---

  // Handle Order Placement
  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amountInput);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      addNotification('error', 'Please enter a valid amount.');
      return;
    }

    const currentCoinPrice = coins[selectedCoin].price;
    const targetPrice = orderType === 'LIMIT' ? parseFloat(limitPriceInput) : currentCoinPrice;

    if (orderType === 'LIMIT' && (isNaN(targetPrice) || targetPrice <= 0)) {
      addNotification('error', 'Please enter a valid limit price.');
      return;
    }

    if (tradeType === 'BUY') {
      // Cost in USDT
      const totalCost = parsedAmount * targetPrice;
      if (wallet.USDT < totalCost) {
        addNotification('error', `Insufficient USDT balance. Needed: $${totalCost.toLocaleString(undefined, { maximumFractionDigits: 2 })}`);
        return;
      }

      // Deduct USDT, add Crypto
      setWallet(prev => ({
        ...prev,
        USDT: prev.USDT - totalCost,
        [selectedCoin]: prev[selectedCoin as keyof typeof prev] + parsedAmount
      }));

      // Add as active position
      idCounter.current += 1;
      const newPos: Position = {
        id: `pos-${idCounter.current}`,
        symbol: selectedCoin,
        type: 'BUY',
        entryPrice: targetPrice,
        size: parsedAmount,
        currentPrice: currentCoinPrice,
        pnl: 0,
        pnlPercent: 0
      };
      setActivePositions(prev => [newPos, ...prev]);
      addNotification('success', `Simulated BUY order of ${parsedAmount} ${selectedCoin} placed at $${targetPrice.toLocaleString()}!`);
    } else {
      // SELL Order
      const availableCoin = wallet[selectedCoin as keyof typeof wallet];
      if (availableCoin < parsedAmount) {
        addNotification('error', `Insufficient ${selectedCoin} balance. Available: ${availableCoin}`);
        return;
      }

      const totalGain = parsedAmount * targetPrice;
      
      // Deduct Crypto, add USDT
      setWallet(prev => ({
        ...prev,
        USDT: prev.USDT + totalGain,
        [selectedCoin]: prev[selectedCoin as keyof typeof prev] - parsedAmount
      }));

      // Add as active short/sell position
      idCounter.current += 1;
      const newPos: Position = {
        id: `pos-${idCounter.current}`,
        symbol: selectedCoin,
        type: 'SELL',
        entryPrice: targetPrice,
        size: parsedAmount,
        currentPrice: currentCoinPrice,
        pnl: 0,
        pnlPercent: 0
      };
      setActivePositions(prev => [newPos, ...prev]);
      addNotification('success', `Simulated SELL order of ${parsedAmount} ${selectedCoin} placed at $${targetPrice.toLocaleString()}!`);
    }

    setAmountInput('');
  };

  // Close simulated position
  const closePosition = (id: string) => {
    const pos = activePositions.find(p => p.id === id);
    if (!pos) return;

    // Return assets to wallet
    const finalValue = pos.type === 'BUY' 
      ? (pos.size * pos.currentPrice)
      : (pos.size * pos.entryPrice + pos.pnl); // shorts return principal + pnl

    setWallet(prev => ({
      ...prev,
      USDT: prev.USDT + finalValue,
      [pos.symbol]: Math.max(0, prev[pos.symbol as keyof typeof prev] - (pos.type === 'BUY' ? pos.size : 0))
    }));

    setActivePositions(prev => prev.filter(p => p.id !== id));
    addNotification('info', `Closed ${pos.type} position for ${pos.symbol}. Realized P&L: $${pos.pnl.toFixed(2)}`);
  };

  // Quick percent balances click helper
  const setAmountPercent = (percent: number) => {
    const coinPrice = orderType === 'LIMIT' ? parseFloat(limitPriceInput) : coins[selectedCoin].price;
    if (isNaN(coinPrice) || coinPrice <= 0) return;

    if (tradeType === 'BUY') {
      const spendableUSDT = wallet.USDT * percent;
      const calculatedQty = spendableUSDT / coinPrice;
      setAmountInput(calculatedQty.toFixed(4));
    } else {
      const ownCoin = wallet[selectedCoin as keyof typeof wallet];
      setAmountInput((ownCoin * percent).toFixed(4));
    }
  };

  // --- SVG CANDLESTICK CHART GRAPHICS CALCULATIONS ---
  const activeCandleSeries = useMemo(() => {
    return historicalCandles[selectedCoin] || [];
  }, [historicalCandles, selectedCoin]);

  const chartMetrics = useMemo(() => {
    if (activeCandleSeries.length === 0) return { min: 0, max: 100, candles: [] };
    
    // Find absolute bounds across wicks (high/low)
    let min = Infinity;
    let max = -Infinity;
    activeCandleSeries.forEach(c => {
      if (c.low < min) min = c.low;
      if (c.high > max) max = c.high;
    });

    // Add 2% breathing room to margins
    const delta = max - min;
    min = Math.max(0.1, min - delta * 0.05);
    max = max + delta * 0.05;

    return { min, max, candles: activeCandleSeries };
  }, [activeCandleSeries]);

  // Helper to convert price to SVG Y-coordinate
  const getPriceY = useCallback((price: number) => {
    const chartHeightSpace = svgHeight - chartPadding.top - chartPadding.bottom;
    const ratio = (price - chartMetrics.min) / (chartMetrics.max - chartMetrics.min);
    return svgHeight - chartPadding.bottom - (ratio * chartHeightSpace);
  }, [chartMetrics.min, chartMetrics.max]);

  // Helper to get candle center X-coordinate
  const getCandleX = useCallback((index: number) => {
    const chartWidthSpace = svgWidth - chartPadding.left - chartPadding.right;
    const numCandles = chartMetrics.candles.length;
    if (numCandles <= 1) return chartPadding.left;
    const step = chartWidthSpace / (numCandles - 1);
    return chartPadding.left + (index * step);
  }, [chartMetrics.candles.length]);

  // Compute points for EMA/Moving Average overlay line
  const movingAveragePoints = useMemo(() => {
    if (activeCandleSeries.length < 3) return '';
    const period = 5; // 5-day smooth line
    const points: string[] = [];

    for (let i = 0; i < activeCandleSeries.length; i++) {
      let sum = 0;
      let count = 0;
      for (let j = Math.max(0, i - period + 1); j <= i; j++) {
        sum += activeCandleSeries[j].close;
        count++;
      }
      const avg = sum / count;
      const x = getCandleX(i);
      const y = getPriceY(avg);
      points.push(`${x},${y}`);
    }
    return points.join(' ');
  }, [activeCandleSeries, getCandleX, getPriceY]);

  // Compute points for bottom gradient Area under price close
  const areaGradientPoints = useMemo(() => {
    if (activeCandleSeries.length === 0) return '';
    const points: string[] = [];
    
    // Start at bottom-left
    points.push(`${getCandleX(0)},${svgHeight - chartPadding.bottom}`);
    
    // High-fidelity curve through close values
    activeCandleSeries.forEach((c, idx) => {
      points.push(`${getCandleX(idx)},${getPriceY(c.close)}`);
    });

    // End at bottom-right
    points.push(`${getCandleX(activeCandleSeries.length - 1)},${svgHeight - chartPadding.bottom}`);
    return points.join(' ');
  }, [activeCandleSeries, getCandleX, getPriceY]);

  // Horizontal Grid Lines
  const gridLines = useMemo(() => {
    const numLines = 5;
    const lines = [];
    const stepPrice = (chartMetrics.max - chartMetrics.min) / (numLines - 1);
    
    for (let i = 0; i < numLines; i++) {
      const price = chartMetrics.min + i * stepPrice;
      lines.push({
        y: getPriceY(price),
        price: price
      });
    }
    return lines;
  }, [chartMetrics, getPriceY]);

  // Handle Chart Hover coordinate matching
  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement, MouseEvent>) => {
    if (!chartContainerRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xCoord = e.clientX - rect.left;
    const svgScaledX = (xCoord / rect.width) * svgWidth;

    // Find nearest candle
    const numCandles = chartMetrics.candles.length;
    const chartWidthSpace = svgWidth - chartPadding.left - chartPadding.right;
    const step = chartWidthSpace / (numCandles - 1);
    
    let closestIndex = Math.round((svgScaledX - chartPadding.left) / step);
    closestIndex = Math.max(0, Math.min(numCandles - 1, closestIndex));
    
    setChartHoverIndex(closestIndex);
  };

  const handleMouseLeave = () => {
    setChartHoverIndex(null);
  };

  // Selected coin metrics helpers
  const currentCoinLive = coins[selectedCoin] || coins.BTC;

  // Blockchain detailed mock data for interactive panel
  const blockchainDetails = {
    Solana: { tps: '65,000', fee: '<$0.0001', time: '400ms', dapps: '1,200+', tvl: '$4.1B', text: 'Monolithic high-performance chain powering institutional micro-transactions.' },
    Ethereum: { tps: '15-45 (L2: 2,000+)', fee: '$1.50 - $12.00', time: '12s', dapps: '4,500+', tvl: '$54.8B', text: 'The industry-standard secure smart contract settlement layer.' },
    Bitcoin: { tps: '7', fee: '$2.00 - $15.00', time: '10m', dapps: 'Taproot/BRC-20', tvl: '$12.2B', text: 'The absolute decentralized store-of-value gold standard on modern web.' },
    BNB: { tps: '2,200', fee: '$0.05', time: '3s', dapps: '2,800+', tvl: '$5.4B', text: 'EVM-compatible high-throughput chain optimized for retail trade.' }
  };

  return (
    <div className="relative min-h-screen bg-[#050505] text-white selection:bg-brand-teal selection:text-black overflow-x-hidden font-sans">
      
      {/* Dynamic Notifications Stack */}
      <div className="fixed top-6 right-6 z-50 flex flex-col gap-3 max-w-md pointer-events-none">
        <AnimatePresence>
          {notifications.map((n) => (
            <motion.div
              key={n.id}
              initial={{ opacity: 0, y: -20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className={`p-4 rounded-xl shadow-lg border pointer-events-auto backdrop-blur-md flex items-center gap-3 ${
                n.type === 'success' 
                  ? 'bg-emerald-950/80 border-emerald-500/30 text-emerald-300 shadow-emerald-900/10'
                  : n.type === 'error'
                  ? 'bg-rose-950/80 border-rose-500/30 text-rose-300 shadow-rose-900/10'
                  : 'bg-zinc-900/90 border-zinc-700/50 text-zinc-300'
              }`}
            >
              <div className="w-2 h-2 rounded-full animate-pulse bg-current" />
              <span className="text-sm font-medium">{n.message}</span>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* BACKGROUND EFFECTS */}
      <div className="absolute top-0 left-0 w-full h-[1000px] pointer-events-none overflow-hidden z-0">
        {/* Neon teal radial lighting behind hero */}
        <div className="absolute top-[-10%] left-1/2 -translate-x-1/2 w-[850px] h-[850px] rounded-full bg-brand-teal/15 blur-[160px]" />
        {/* Soft cyan gradient secondary glow */}
        <div className="absolute top-[20%] left-[10%] w-[600px] h-[600px] rounded-full bg-brand-cyan/10 blur-[140px]" />
        {/* Background Grid Pattern */}
        <div className="absolute inset-0 opacity-[0.03] [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_80%)]" 
             style={{ backgroundImage: `radial-gradient(circle_at_1px_1px, white 1px, transparent 0)`, backgroundSize: '24px 24px' }} />
      </div>

      {/* --- HEADER NAVIGATION --- */}
      <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#050505]/75 backdrop-blur-md transition-all duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          
          {/* Logo */}
          <div className="flex items-center gap-2.5 group cursor-pointer" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-teal to-brand-cyan p-[1px] flex items-center justify-center shadow-lg shadow-brand-teal/10">
              <div className="w-full h-full rounded-[11px] bg-[#050505] flex items-center justify-center overflow-hidden">
                <span className="text-transparent bg-clip-text bg-gradient-to-tr from-brand-teal to-brand-cyan font-bold text-xl tracking-tight">X</span>
              </div>
            </div>
            <span className="text-xl font-bold tracking-wider text-white">
              Crypto<span className="text-brand-teal">X</span>
            </span>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1">
            {['Home', 'Markets', 'Trading', 'Why Choose Us', 'FAQ'].map((tab) => {
              const elementId = tab.toLowerCase().replace(/\s+/g, '-');
              return (
                <button
                  key={tab}
                  onClick={() => {
                    const el = document.getElementById(elementId);
                    if (el) {
                      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-400 hover:text-white rounded-lg transition-colors duration-200"
                >
                  {tab}
                </button>
              );
            })}
          </nav>

          {/* Nav Right CTAs */}
          <div className="flex items-center gap-4">
            <button 
              onClick={() => addNotification('info', 'Demo trading mode is fully unlocked! Use the trading dashboard below to simulate trades.')}
              className="text-sm font-medium text-gray-400 hover:text-white transition-colors duration-200"
            >
              Login
            </button>
            <button
              onClick={() => {
                const el = document.getElementById('trading');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className="relative px-5 py-2.5 rounded-xl text-sm font-semibold tracking-wide text-black bg-brand-teal hover:bg-[#00E5C3]/90 transition-all duration-300 hover:shadow-[0_0_20px_rgba(0,229,195,0.4)]"
            >
              Get Started
            </button>
          </div>

        </div>
      </header>

      {/* ================= HERO SECTION ================= */}
      <section id="home" className="relative pt-12 pb-24 md:pt-20 md:pb-32 overflow-visible">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-center">
            
            {/* Left Copy */}
            <div className="lg:col-span-7 flex flex-col items-start z-10 text-left">
              
              {/* Badge */}
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full glass-card border-white/10 text-xs font-semibold text-brand-teal mb-6 tracking-wide">
                <Sparkles className="w-3.5 h-3.5 animate-pulse text-brand-teal" />
                <span>CYBERPUNK ALGORITHMIC ENGINE LIVE</span>
              </div>

              {/* Headline */}
              <h1 className="text-4xl sm:text-6xl lg:text-[70px] font-black tracking-tight leading-[1.08] text-white mb-6">
                Trade Crypto <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-teal to-brand-cyan text-glow-teal">
                  Smarter
                </span>
                , Faster & Securely
              </h1>

              {/* Subheadline */}
              <p className="text-base sm:text-lg text-gray-400 leading-relaxed mb-10 max-w-xl">
                Experience institutional-grade cryptocurrency trading with AI-powered insights, real-time analytics, and secure multi-chain infrastructure.
              </p>

              {/* Call To Actions */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 w-full sm:w-auto">
                <button
                  onClick={() => {
                    const el = document.getElementById('trading');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="px-8 py-4 rounded-xl font-bold tracking-wide text-black bg-gradient-to-r from-brand-teal to-brand-cyan hover:opacity-95 transition-all duration-300 hover:shadow-[0_0_25px_rgba(0,229,195,0.35)] text-center cursor-pointer"
                >
                  Start Trading
                </button>
                <button
                  onClick={() => addNotification('info', 'Check out the interactive Trading Dashboard and supported blockchains below!')}
                  className="px-8 py-4 rounded-xl font-bold tracking-wide text-white border border-white/10 hover:border-brand-teal/50 hover:bg-white/[0.02] transition-all duration-300 text-center flex items-center justify-center gap-2"
                >
                  <span>Watch Demo</span>
                  <Play className="w-4 h-4 text-brand-teal" />
                </button>
              </div>

              {/* Rapid Stats Row */}
              <div className="grid grid-cols-3 gap-8 mt-12 pt-12 border-t border-white/[0.06] w-full max-w-lg">
                <div>
                  <p className="text-2xl sm:text-3xl font-black text-white">$18B+</p>
                  <p className="text-xs text-gray-500 mt-1 uppercase tracking-wider">Volume</p>
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-black text-white">2.1M+</p>
                  <p className="text-xs text-gray-500 mt-1 uppercase tracking-wider">Users</p>
                </div>
                <div>
                  <p className="text-2xl sm:text-3xl font-black text-white">99.99%</p>
                  <p className="text-xs text-gray-500 mt-1 uppercase tracking-wider">Uptime</p>
                </div>
              </div>

            </div>

            {/* Right Interactive Hero Canvas */}
            <div className="lg:col-span-5 relative w-full h-[540px] md:h-[600px] flex items-center justify-center">
              
              {/* Central glowing core sphere */}
              <div className="absolute w-[320px] h-[320px] rounded-full bg-brand-teal/10 blur-[90px] animate-pulse-slow" />
              
              {/* Orbiting ring decoration */}
              <div className="absolute w-[440px] h-[440px] rounded-full border border-white/[0.03] animate-slow-spin pointer-events-none" />
              <div className="absolute w-[280px] h-[280px] rounded-full border border-dashed border-brand-teal/10 animate-slow-spin pointer-events-none [animation-direction:reverse]" />

              {/* CARD 1: Portfolio Allocation Widget (Floating Left) */}
              <motion.div
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: [0, -12, 0] }}
                transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute top-[8%] left-[2%] z-10 w-[240px] glass-card rounded-2xl p-5 border-white/10 shadow-[0_15px_40px_rgba(0,0,0,0.5)] cursor-pointer"
                onClick={() => addNotification('info', 'Portfolio overview displays current asset valuations in real-time.')}
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-brand-teal/10 flex items-center justify-center">
                      <Wallet className="w-4 h-4 text-brand-teal" />
                    </div>
                    <span className="text-xs font-bold text-gray-300">My Portfolio</span>
                  </div>
                  <span className="text-[10px] text-emerald-400 font-semibold tracking-wider flex items-center gap-0.5 bg-emerald-950/50 px-1.5 py-0.5 rounded">
                    <TrendingUp className="w-2.5 h-2.5" />
                    +18.4%
                  </span>
                </div>

                <div className="mb-4">
                  <p className="text-xs text-gray-500 font-medium">Portfolio Balance</p>
                  <p className="text-2xl font-black text-white mt-1">
                    $125,430.22
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#00E5C3]" />
                      <span className="text-gray-400 font-medium">BTC</span>
                    </div>
                    <span className="text-white font-bold">$93,162.50</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#00B8FF]" />
                      <span className="text-gray-400 font-medium">ETH</span>
                    </div>
                    <span className="text-white font-bold">$28,184.92</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-yellow-400" />
                      <span className="text-gray-400 font-medium">SOL</span>
                    </div>
                    <span className="text-white font-bold">$4,870.80</span>
                  </div>
                </div>
              </motion.div>

              {/* CARD 2: Quick Market Stats (Floating Right/Center) */}
              <motion.div
                initial={{ y: -20, opacity: 0 }}
                animate={{ y: [0, 10, 0] }}
                transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
                className="absolute top-[48%] right-[2%] z-10 w-[250px] glass-card rounded-2xl p-5 border-white/10 shadow-[0_15px_40px_rgba(0,0,0,0.5)] cursor-pointer"
                onClick={() => addNotification('info', 'Click on standard token prices to inspect charts in dashboard below.')}
              >
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold text-gray-300">Live Hot Tokens</span>
                  <div className="flex items-center gap-1">
                    <div className="w-1.5 h-1.5 rounded-full bg-brand-teal animate-ping" />
                    <span className="text-[10px] text-gray-500 uppercase font-mono">Real-time</span>
                  </div>
                </div>

                <div className="space-y-3.5">
                  {Object.values(coins).slice(0, 3).map((token) => (
                    <div 
                      key={token.symbol} 
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedCoin(token.symbol);
                        addNotification('info', `Switched active dashboard view to ${token.name}`);
                      }}
                      className={`flex items-center justify-between p-1.5 rounded-lg transition-all duration-300 hover:bg-white/[0.04] ${
                        selectedCoin === token.symbol ? 'bg-white/[0.03] border border-white/10' : 'border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-white/5 flex items-center justify-center font-bold text-xs" style={{ color: token.color }}>
                          {token.symbol[0]}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-white leading-none">{token.symbol}</p>
                          <p className="text-[10px] text-gray-500 mt-0.5">{token.name}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold text-white">${token.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}</p>
                        <p className={`text-[10px] font-semibold mt-0.5 flex items-center justify-end gap-0.5 ${
                          token.change24h >= 0 ? 'text-emerald-400' : 'text-rose-400'
                        }`}>
                          {token.change24h >= 0 ? '+' : ''}{token.change24h.toFixed(2)}%
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>

              {/* CARD 3: Simulated Live Alert / System Log (Floating Bottom Left) */}
              <motion.div
                initial={{ y: 30, opacity: 0 }}
                animate={{ y: [0, -8, 0] }}
                transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}
                className="absolute bottom-[6%] left-[8%] z-10 w-[200px] glass-card rounded-xl p-3.5 border-white/10 flex items-center gap-3 shadow-lg shadow-black/40"
              >
                <div className="w-8 h-8 rounded-lg bg-[#00FFB2]/10 flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4 text-[#00FFB2]" />
                </div>
                <div className="overflow-hidden">
                  <p className="text-[10px] text-gray-500 uppercase font-mono">AI Trading Alert</p>
                  <p className="text-xs font-bold text-white truncate mt-0.5">SOL breakout buy</p>
                </div>
              </motion.div>

            </div>

          </div>

        </div>
      </section>

      {/* ================= LIVE TICKER TAPE / MARKETS ================= */}
      <section id="markets" className="py-8 border-y border-white/[0.06] bg-black/60 relative z-20 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-brand-teal animate-pulse" />
              <p className="text-sm font-semibold tracking-wider text-gray-400 uppercase">Live Global Feeds</p>
            </div>
            
            <div className="grid grid-cols-2 md:flex items-center gap-6 md:gap-10 w-full md:w-auto">
              {Object.values(coins).map((coin) => {
                const flash = priceFlash[coin.symbol];
                return (
                  <div 
                    key={coin.symbol} 
                    onClick={() => {
                      setSelectedCoin(coin.symbol);
                      addNotification('info', `Switched active chart to ${coin.name}`);
                    }}
                    className={`flex items-center justify-between md:justify-start gap-4 p-2.5 rounded-xl transition-all duration-300 hover:bg-white/[0.04] cursor-pointer border ${
                      selectedCoin === coin.symbol 
                        ? 'border-brand-teal/20 bg-brand-teal/[0.02]' 
                        : 'border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-white/[0.04] flex items-center justify-center text-sm font-black" style={{ color: coin.color }}>
                        {coin.symbol}
                      </div>
                      <div>
                        <span className="text-sm font-bold text-white block leading-none">{coin.symbol}/USDT</span>
                        <span className="text-[10px] text-gray-500 mt-1 block">{coin.name}</span>
                      </div>
                    </div>
                    
                    <div className="text-right">
                      <span className={`text-sm font-bold block transition-all duration-300 font-mono ${
                        flash === 'up' 
                          ? 'text-emerald-400 text-glow-teal scale-105' 
                          : flash === 'down'
                          ? 'text-rose-400 text-glow-cyan scale-105'
                          : 'text-white'
                      }`}>
                        ${coin.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </span>
                      <span className={`text-[11px] font-semibold flex items-center justify-end gap-0.5 mt-0.5 ${
                        coin.change24h >= 0 ? 'text-[#00FFB2]' : 'text-[#FF5C7A]'
                      }`}>
                        {coin.change24h >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                        {coin.change24h >= 0 ? '+' : ''}{coin.change24h.toFixed(2)}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ================= INTERACTIVE TRADING DASHBOARD PREVIEW ================= */}
      <section id="trading" className="py-24 relative z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          {/* Header */}
          <div className="text-center max-w-3xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0B0B0D] border border-white/[0.06] text-xs font-semibold text-brand-teal mb-4 uppercase tracking-widest">
              <Cpu className="w-3.5 h-3.5" />
              <span>Institutional Trading Arena</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight mb-4">
              Premium Trading Terminal
            </h2>
            <p className="text-gray-400 text-base sm:text-lg">
              Test your strategy with our simulated matching engine. Tap tokens, execute mock trades, and manage open positions instantly.
            </p>
          </div>

          {/* Grid Container */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
            
            {/* COLUMN 1: LEFT PANEL - Ticking Order Book (3 cols) */}
            <div className="xl:col-span-3 glass-card rounded-2xl p-5 border-white/[0.08] flex flex-col justify-between h-[640px]">
              <div>
                {/* Header */}
                <div className="flex items-center justify-between mb-4 pb-4 border-b border-white/[0.06]">
                  <span className="text-xs font-bold tracking-wider text-gray-400 uppercase">Order Book</span>
                  <div className="flex gap-1.5">
                    <button className="p-1 rounded bg-brand-teal/10 text-brand-teal border border-brand-teal/20" title="All orders">
                      <Layers className="w-3.5 h-3.5" />
                    </button>
                    <button className="p-1 rounded bg-zinc-900 text-zinc-500 border border-transparent" title="Buy book only">
                      <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                    </button>
                    <button className="p-1 rounded bg-zinc-900 text-zinc-500 border border-transparent" title="Sell book only">
                      <TrendingDown className="w-3.5 h-3.5 text-rose-500" />
                    </button>
                  </div>
                </div>

                {/* Sub headers */}
                <div className="grid grid-cols-3 text-[10px] uppercase font-mono tracking-wider text-gray-500 mb-2">
                  <span>Price(USDT)</span>
                  <span className="text-right">Size({selectedCoin})</span>
                  <span className="text-right">Total({selectedCoin})</span>
                </div>

                {/* ASKS (SELLS) - Sitting above */}
                <div className="space-y-[3px] min-h-[175px] flex flex-col justify-end">
                  {orderBook.asks.map((ask, idx) => {
                    const depthPercent = Math.min(100, (ask.total / (orderBook.asks[orderBook.asks.length - 1]?.total || 1)) * 100);
                    return (
                      <div key={`ask-${idx}`} className="relative grid grid-cols-3 text-xs font-mono py-1 cursor-pointer hover:bg-white/[0.03]">
                        {/* Gradient Depth indicator behind row */}
                        <div className="absolute right-0 top-0 bottom-0 bg-rose-500/5 transition-all duration-300" style={{ width: `${depthPercent}%` }} />
                        
                        <span className="text-[#FF5C7A] font-bold z-10">${ask.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        <span className="text-right text-gray-300 z-10">{ask.size.toFixed(3)}</span>
                        <span className="text-right text-gray-500 z-10">{ask.total.toFixed(2)}</span>
                      </div>
                    );
                  })}
                </div>

                {/* Spread Metrics display */}
                <div className="my-3 py-2 border-y border-white/[0.06] flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg font-black text-white font-mono leading-none">
                      ${currentCoinLive.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                    {currentCoinLive.change24h >= 0 ? (
                      <span className="text-emerald-400 bg-emerald-950/40 text-[10px] font-bold px-1 py-0.5 rounded flex items-center gap-0.5">
                        <TrendingUp className="w-2.5 h-2.5" />
                        {currentCoinLive.change24h.toFixed(1)}%
                      </span>
                    ) : (
                      <span className="text-rose-400 bg-rose-950/40 text-[10px] font-bold px-1 py-0.5 rounded flex items-center gap-0.5">
                        <TrendingDown className="w-2.5 h-2.5" />
                        {currentCoinLive.change24h.toFixed(1)}%
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-gray-500">Spread: ${(currentCoinLive.price * 0.001).toFixed(2)}</span>
                </div>

                {/* BIDS (BUYS) - Sitting below */}
                <div className="space-y-[3px] min-h-[175px]">
                  {orderBook.bids.map((bid, idx) => {
                    const depthPercent = Math.min(100, (bid.total / (orderBook.bids[orderBook.bids.length - 1]?.total || 1)) * 100);
                    return (
                      <div key={`bid-${idx}`} className="relative grid grid-cols-3 text-xs font-mono py-1 cursor-pointer hover:bg-white/[0.03]">
                        {/* Gradient Depth indicator behind row */}
                        <div className="absolute right-0 top-0 bottom-0 bg-emerald-500/5 transition-all duration-300" style={{ width: `${depthPercent}%` }} />
                        
                        <span className="text-[#00FFB2] font-bold z-10">${bid.price.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                        <span className="text-right text-gray-300 z-10">{bid.size.toFixed(3)}</span>
                        <span className="text-right text-gray-500 z-10">{bid.total.toFixed(2)}</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Connected Status */}
              <div className="pt-4 border-t border-white/[0.06] flex items-center justify-between text-[10px] text-gray-500 font-mono">
                <span className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-brand-teal animate-pulse" />
                  ENGINE OK
                </span>
                <span>PING: {mockPing}MS</span>
              </div>

            </div>

            {/* COLUMN 2: CENTER PANEL - Candlestick Chart (6 cols) */}
            <div className="xl:col-span-6 flex flex-col gap-6">
              
              {/* Actual interactive SVG Chart Card */}
              <div className="glass-card rounded-2xl p-5 border-white/[0.08] flex flex-col justify-between h-[440px] relative overflow-hidden" ref={chartContainerRef}>
                
                {/* Background lighting blobs inside the chart */}
                <div className="absolute top-[30%] left-[40%] w-[150px] h-[150px] rounded-full bg-brand-teal/5 blur-[50px] pointer-events-none" />

                {/* Chart Toolbar Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.06] z-10">
                  <div className="flex items-center gap-3">
                    <div className="px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-black flex items-center gap-2">
                      <span style={{ color: currentCoinLive.color }}>●</span>
                      <span>{selectedCoin}/USDT</span>
                    </div>
                    <span className="text-[11px] text-gray-500 uppercase tracking-widest font-mono">Simulated chart</span>
                  </div>

                  {/* Interval Selection Toggles */}
                  <div className="flex bg-black/60 rounded-xl p-0.5 border border-white/[0.06] self-start sm:self-auto">
                    {['1H', '4H', '1D', '1W'].map((interval) => (
                      <button
                        key={interval}
                        onClick={() => {
                          setSelectedInterval(interval);
                          addNotification('info', `Switched interval to ${interval}. Generating new mock candle dynamics.`);
                        }}
                        className={`px-3 py-1 rounded-lg text-xs font-bold uppercase transition-all duration-200 ${
                          selectedInterval === interval 
                            ? 'bg-brand-teal text-black shadow-md shadow-brand-teal/20' 
                            : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        {interval}
                      </button>
                    ))}
                  </div>
                </div>

                {/* SVG Live Render Stage */}
                <div className="relative w-full h-[260px] flex-grow mt-4 select-none">
                  
                  {activeCandleSeries.length === 0 ? (
                    <div className="w-full h-full flex items-center justify-center text-sm text-gray-500">
                      Loading chart vectors...
                    </div>
                  ) : (
                    <svg 
                      viewBox={`0 0 ${svgWidth} ${svgHeight}`} 
                      className="w-full h-full"
                      onMouseMove={handleMouseMove}
                      onMouseLeave={handleMouseLeave}
                    >
                      {/* Defs block for visual styling overlays */}
                      <defs>
                        <linearGradient id="chartAreaGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--color-brand-teal)" stopOpacity="0.08" />
                          <stop offset="100%" stopColor="var(--color-brand-teal)" stopOpacity="0.0" />
                        </linearGradient>
                      </defs>

                      {/* Dotted Grid lines */}
                      {gridLines.map((line, i) => (
                        <g key={`grid-${i}`}>
                          <line 
                            x1={chartPadding.left} 
                            y1={line.y} 
                            x2={svgWidth - chartPadding.right} 
                            y2={line.y} 
                            stroke="rgba(255, 255, 255, 0.04)" 
                            strokeDasharray="4 4" 
                          />
                          {/* Price Label axis right */}
                          <text 
                            x={svgWidth - chartPadding.right + 10} 
                            y={line.y + 4} 
                            fill="rgba(156, 163, 175, 0.5)" 
                            fontSize="10" 
                            className="font-mono"
                          >
                            ${line.price.toLocaleString(undefined, { maximumFractionDigits: 0 })}
                          </text>
                        </g>
                      ))}

                      {/* Close Price glowing Area backdrop underlay */}
                      <polygon points={areaGradientPoints} fill="url(#chartAreaGrad)" />

                      {/* Connecting Line (close values) */}
                      <polyline 
                        fill="none" 
                        stroke="rgba(0, 229, 195, 0.25)" 
                        strokeWidth="1.5" 
                        points={activeCandleSeries.map((c, i) => `${getCandleX(i)},${getPriceY(c.close)}`).join(' ')} 
                      />

                      {/* Render individual candlesticks */}
                      {activeCandleSeries.map((candle, idx) => {
                        const x = getCandleX(idx);
                        const yOpen = getPriceY(candle.open);
                        const yClose = getPriceY(candle.close);
                        const yHigh = getPriceY(candle.high);
                        const yLow = getPriceY(candle.low);

                        const isGreen = candle.close >= candle.open;
                        const candleColor = isGreen ? '#00FFB2' : '#FF5C7A';
                        const candleWidth = 14;

                        return (
                          <g key={`candle-${idx}`} className="opacity-90 hover:opacity-100 transition-opacity">
                            {/* Wick line */}
                            <line 
                              x1={x} 
                              y1={yLow} 
                              x2={x} 
                              y2={yHigh} 
                              stroke={candleColor} 
                              strokeWidth="1.5" 
                            />
                            {/* Body rectangle */}
                            <rect 
                              x={x - candleWidth / 2} 
                              y={Math.min(yOpen, yClose)} 
                              width={candleWidth} 
                              height={Math.max(2, Math.abs(yClose - yOpen))} 
                              fill={candleColor}
                              rx="1.5"
                            />
                          </g>
                        );
                      })}

                      {/* Technical indicator exponential MA line */}
                      <polyline 
                        fill="none" 
                        stroke="var(--color-brand-cyan)" 
                        strokeWidth="1.5" 
                        strokeDasharray="1 1"
                        points={movingAveragePoints} 
                        className="opacity-70"
                      />

                      {/* Live Price Horizontal Tracker Line */}
                      <g>
                        <line 
                          x1={chartPadding.left} 
                          y1={getPriceY(currentCoinLive.price)} 
                          x2={svgWidth - chartPadding.right} 
                          y2={getPriceY(currentCoinLive.price)} 
                          stroke={currentCoinLive.change24h >= 0 ? '#00FFB2' : '#FF5C7A'} 
                          strokeWidth="1" 
                          strokeDasharray="3 3" 
                        />
                        <rect 
                          x={svgWidth - chartPadding.right + 4} 
                          y={getPriceY(currentCoinLive.price) - 8} 
                          width="72" 
                          height="16" 
                          fill={currentCoinLive.change24h >= 0 ? 'rgba(0, 255, 178, 0.15)' : 'rgba(255, 92, 122, 0.15)'} 
                          stroke={currentCoinLive.change24h >= 0 ? '#00FFB2' : '#FF5C7A'} 
                          strokeWidth="0.5"
                          rx="3"
                        />
                        <text 
                          x={svgWidth - chartPadding.right + 8} 
                          y={getPriceY(currentCoinLive.price) + 3} 
                          fill="white" 
                          fontSize="9" 
                          className="font-mono font-bold"
                        >
                          ${currentCoinLive.price.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                        </text>
                      </g>

                      {/* Crosshair Hover State Overlay */}
                      {chartHoverIndex !== null && chartMetrics.candles[chartHoverIndex] && (
                        <g>
                          {/* Vertical line crosshair */}
                          <line 
                            x1={getCandleX(chartHoverIndex)} 
                            y1={chartPadding.top} 
                            x2={getCandleX(chartHoverIndex)} 
                            y2={svgHeight - chartPadding.bottom} 
                            stroke="rgba(255, 255, 255, 0.2)" 
                            strokeDasharray="2 2" 
                          />
                          {/* Horizontal line crosshair */}
                          <line 
                            x1={chartPadding.left} 
                            y1={getPriceY(chartMetrics.candles[chartHoverIndex].close)} 
                            x2={svgWidth - chartPadding.right} 
                            y2={getPriceY(chartMetrics.candles[chartHoverIndex].close)} 
                            stroke="rgba(255, 255, 255, 0.2)" 
                            strokeDasharray="2 2" 
                          />
                          {/* Pulsing focal node indicator */}
                          <circle 
                            cx={getCandleX(chartHoverIndex)} 
                            cy={getPriceY(chartMetrics.candles[chartHoverIndex].close)} 
                            r="5" 
                            fill="var(--color-brand-teal)" 
                            stroke="white" 
                            strokeWidth="1.5" 
                          />
                        </g>
                      )}
                    </svg>
                  )}

                  {/* HTML Hover Tooltip Inside Chart Coordinates */}
                  {chartHoverIndex !== null && chartMetrics.candles[chartHoverIndex] && (
                    <div 
                      className="absolute z-30 glass-card p-3 rounded-xl border-white/20 text-[11px] font-mono shadow-xl flex flex-col gap-1 text-left w-36 pointer-events-none"
                      style={{
                        left: `${Math.min(70, Math.max(5, (getCandleX(chartHoverIndex) / svgWidth) * 100))}%`,
                        top: '10%'
                      }}
                    >
                      <p className="text-gray-400 font-bold border-b border-white/10 pb-1 mb-1">
                        {chartMetrics.candles[chartHoverIndex].time}
                      </p>
                      <p className="flex justify-between">
                        <span>OPEN:</span> 
                        <span className="text-white">${chartMetrics.candles[chartHoverIndex].open.toLocaleString(undefined, { maximumFractionDigits: 1 })}</span>
                      </p>
                      <p className="flex justify-between text-emerald-400">
                        <span>HIGH:</span> 
                        <span>${chartMetrics.candles[chartHoverIndex].high.toLocaleString(undefined, { maximumFractionDigits: 1 })}</span>
                      </p>
                      <p className="flex justify-between text-rose-400">
                        <span>LOW:</span> 
                        <span>${chartMetrics.candles[chartHoverIndex].low.toLocaleString(undefined, { maximumFractionDigits: 1 })}</span>
                      </p>
                      <p className="flex justify-between font-bold text-brand-teal">
                        <span>CLOSE:</span> 
                        <span>${chartMetrics.candles[chartHoverIndex].close.toLocaleString(undefined, { maximumFractionDigits: 1 })}</span>
                      </p>
                    </div>
                  )}

                </div>

                {/* Bottom Chart Footer Indicators */}
                <div className="flex items-center justify-between mt-2 pt-3 border-t border-white/[0.04] text-[11px] text-gray-500">
                  <span className="flex items-center gap-1.5 font-mono text-xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-brand-teal" />
                    EMA(5) Line
                  </span>
                  <span className="font-mono uppercase">Volume 24H: {currentCoinLive.volume24h}</span>
                </div>

              </div>

              {/* Open Positions / Orders Log (Lower part of dashboard preview) */}
              <div className="glass-card rounded-2xl p-5 border-white/[0.08] min-h-[176px] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] mb-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-white">Active simulated positions</span>
                      <span className="bg-brand-teal/10 text-brand-teal text-[10px] font-bold px-2 py-0.5 rounded-full">
                        {activePositions.length} Open
                      </span>
                    </div>
                    <span className="text-[10px] text-gray-500 font-mono">Deducts instantly on close</span>
                  </div>

                  {activePositions.length === 0 ? (
                    <div className="py-6 text-center text-xs text-gray-500 font-medium">
                      No active positions. Execute a mock order in the right panel to get started!
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[110px] overflow-y-auto pr-1">
                      {activePositions.map((pos) => (
                        <div key={pos.id} className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.02] border border-white/[0.04] text-xs">
                          <div className="flex items-center gap-3">
                            <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded leading-none ${
                              pos.type === 'BUY' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-rose-500/10 text-rose-400'
                            }`}>
                              {pos.type}
                            </span>
                            <div>
                              <span className="font-bold text-white">{pos.symbol}/USDT</span>
                              <span className="text-[10px] text-gray-500 block">Qty: {pos.size}</span>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-x-8 text-right font-mono">
                            <div>
                              <p className="text-[10px] text-gray-500">Entry / Price</p>
                              <p className="text-white font-medium">
                                ${pos.entryPrice.toLocaleString()} / ${pos.currentPrice.toLocaleString(undefined, { maximumFractionDigits: 1 })}
                              </p>
                            </div>
                            <div>
                              <p className="text-[10px] text-gray-500">Unrealized P&L</p>
                              <p className={`font-bold ${pos.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {pos.pnl >= 0 ? '+' : ''}${pos.pnl.toFixed(2)} ({pos.pnlPercent.toFixed(2)}%)
                              </p>
                            </div>
                          </div>

                          <button 
                            onClick={() => closePosition(pos.id)}
                            className="px-2.5 py-1.5 rounded-lg text-[10px] font-extrabold bg-white/5 text-gray-300 hover:bg-brand-teal hover:text-black hover:shadow-[0_0_12px_rgba(0,229,195,0.3)] transition-all shrink-0"
                          >
                            Close
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

            </div>

            {/* COLUMN 3: RIGHT PANEL - Buy / Sell Panel & Recent Trades (3 cols) */}
            <div className="xl:col-span-3 flex flex-col gap-6">
              
              {/* Core Execution Panel */}
              <div className="glass-card rounded-2xl p-5 border-white/[0.08] flex flex-col justify-between h-[360px]">
                <form onSubmit={handlePlaceOrder} className="h-full flex flex-col justify-between">
                  <div>
                    {/* Execution Toggles (BUY/SELL) */}
                    <div className="grid grid-cols-2 bg-black/60 rounded-xl p-1 border border-white/[0.05] mb-4">
                      <button
                        type="button"
                        onClick={() => setTradeType('BUY')}
                        className={`py-2 rounded-lg text-xs font-bold transition-all uppercase ${
                          tradeType === 'BUY' 
                            ? 'bg-[#00FFB2] text-black shadow-lg shadow-emerald-500/10' 
                            : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        Buy
                      </button>
                      <button
                        type="button"
                        onClick={() => setTradeType('SELL')}
                        className={`py-2 rounded-lg text-xs font-bold transition-all uppercase ${
                          tradeType === 'SELL' 
                            ? 'bg-[#FF5C7A] text-white shadow-lg shadow-rose-500/10' 
                            : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        Sell
                      </button>
                    </div>

                    {/* Order Type Toggle (Limit / Market) */}
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-[11px] text-gray-400 uppercase tracking-wider font-semibold">Type</span>
                      <div className="flex gap-2 bg-zinc-950 p-0.5 rounded-lg border border-white/5">
                        {['MARKET', 'LIMIT'].map((type) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setOrderType(type as 'MARKET' | 'LIMIT')}
                            className={`px-2.5 py-1 rounded-md text-[10px] font-bold ${
                              orderType === type 
                                ? 'bg-white/10 text-white' 
                                : 'text-gray-500 hover:text-gray-300'
                            }`}
                          >
                            {type}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Limit Price Field (If Limit selected) */}
                    {orderType === 'LIMIT' && (
                      <div className="mb-4">
                        <label className="text-[10px] uppercase font-bold text-gray-500 block mb-1">Limit Price (USDT)</label>
                        <div className="relative rounded-xl bg-black/40 border border-white/10 px-3 py-2 flex items-center justify-between">
                          <input 
                            type="number" 
                            step="any"
                            value={limitPriceInput}
                            onChange={(e) => setLimitPriceInput(e.target.value)}
                            className="bg-transparent text-sm font-bold font-mono text-white w-full pr-2"
                          />
                          <span className="text-xs font-bold text-gray-500 font-mono">USDT</span>
                        </div>
                      </div>
                    )}

                    {/* Quantity Amount Field */}
                    <div className="mb-4">
                      <div className="flex justify-between items-center mb-1">
                        <label className="text-[10px] uppercase font-bold text-gray-500">Amount ({selectedCoin})</label>
                        <span className="text-[10px] text-gray-400 font-mono">
                          Bal: {tradeType === 'BUY' 
                            ? `$${wallet.USDT.toLocaleString(undefined, { maximumFractionDigits: 1 })} USDT` 
                            : `${wallet[selectedCoin as keyof typeof wallet] || 0} ${selectedCoin}`}
                        </span>
                      </div>
                      <div className="relative rounded-xl bg-black/40 border border-white/10 px-3 py-2 flex items-center justify-between">
                        <input 
                          type="number" 
                          step="any"
                          placeholder="0.00"
                          value={amountInput}
                          onChange={(e) => setAmountInput(e.target.value)}
                          className="bg-transparent text-sm font-bold font-mono text-white w-full pr-2"
                        />
                        <span className="text-xs font-bold text-gray-500 font-mono">{selectedCoin}</span>
                      </div>
                    </div>

                    {/* Quick Percentage Helpers */}
                    <div className="grid grid-cols-4 gap-1.5 mb-4">
                      {[0.25, 0.50, 0.75, 1.0].map((perc) => (
                        <button
                          key={perc}
                          type="button"
                          onClick={() => setAmountPercent(perc)}
                          className="py-1 rounded-lg bg-white/5 border border-white/[0.04] text-[10px] font-bold text-gray-400 hover:text-brand-teal hover:border-brand-teal/20 transition-all font-mono"
                        >
                          {perc * 100}%
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Place Order CTA Button */}
                  <button
                    type="submit"
                    className={`w-full py-3.5 rounded-xl font-bold text-sm uppercase tracking-wider transition-all duration-300 ${
                      tradeType === 'BUY' 
                        ? 'bg-[#00FFB2] text-black hover:shadow-[0_0_20px_rgba(0,255,178,0.3)]' 
                        : 'bg-[#FF5C7A] text-white hover:shadow-[0_0_20px_rgba(255,92,122,0.3)]'
                    }`}
                  >
                    Place Simulated {tradeType}
                  </button>
                </form>
              </div>

              {/* Recent Executions Log Feed */}
              <div className="glass-card rounded-2xl p-5 border-white/[0.08] h-[256px] flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between pb-3 border-b border-white/[0.06] mb-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-gray-400">Recent Trades</span>
                    <span className="w-2.5 h-2.5 rounded-full bg-brand-cyan animate-pulse" />
                  </div>

                  <div className="space-y-2 max-h-[170px] overflow-y-auto pr-1">
                    {recentTrades.map((trade) => (
                      <div key={trade.id} className="flex items-center justify-between text-xs font-mono py-1 border-b border-white/[0.02]">
                        <span className="text-gray-500">{trade.time}</span>
                        <span className={`font-bold ${trade.type === 'BUY' ? 'text-[#00FFB2]' : 'text-[#FF5C7A]'}`}>
                          ${trade.price.toLocaleString(undefined, { minimumFractionDigits: 1 })}
                        </span>
                        <span className="text-right text-gray-300">{trade.size.toFixed(4)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

            </div>

          </div>

        </div>
      </section>

      {/* ================= FEATURES SECTION ================= */}
      <section className="py-24 bg-black/40 relative z-20 border-t border-white/[0.04]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          {/* Header */}
          <div className="text-center max-w-3xl mx-auto mb-20">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0B0B0D] border border-white/[0.06] text-xs font-semibold text-brand-teal mb-4 uppercase tracking-widest">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Full Toolkit Overview</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight mb-4">
              Powerful Tools for Modern Traders
            </h2>
            <p className="text-gray-400 text-base sm:text-lg">
              Everything you need to navigate the markets, monitor portfolios, and execute with absolute confidence.
            </p>
          </div>

          {/* Features Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            
            {[
              { title: 'AI Trading Signals', desc: 'Predictive analytics model scanning multi-chain smart contracts and news streams for breakouts.', icon: Sparkles },
              { title: 'Portfolio Tracking', desc: 'Comprehensive unified balance tracking displaying dynamic ROI, cost bases, and growth charts.', icon: Wallet },
              { title: 'Real-Time Vector Charts', desc: 'Interactive TradingView inspired candles with customizable overlays and precision technical indicators.', icon: LineChart },
              { title: 'Sub-second Execution', desc: 'Custom state routers guaranteeing lightning-fast matching execution under any condition.', icon: Zap },
              { title: 'Cold Wallet Security', desc: 'Multi-party computation (MPC) and strict vault keys keeping assets heavily fortified offline.', icon: Shield },
              { title: 'DeFi Copy Trading', desc: 'Instantly mirror high-ROI wallets across chains with configurable margin allocation rules.', icon: Users }
            ].map((f, i) => (
              <div 
                key={i} 
                className="glass-card rounded-2xl p-8 border-white/5 hover:border-brand-teal/20 transition-all duration-300 relative group cursor-pointer"
                onClick={() => addNotification('info', `${f.title} interface module is fully configured in this SaaS framework.`)}
              >
                {/* Accent hover corner lighting */}
                <div className="absolute top-0 right-0 w-16 h-16 bg-gradient-to-bl from-brand-teal/5 to-transparent rounded-tr-2xl group-hover:from-brand-teal/15 transition-all duration-300" />
                
                <div className="w-12 h-12 rounded-xl bg-brand-teal/10 flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300">
                  <f.icon className="w-6 h-6 text-brand-teal" />
                </div>
                
                <h3 className="text-lg font-bold text-white mb-3 tracking-tight group-hover:text-brand-teal transition-colors">
                  {f.title}
                </h3>
                <p className="text-sm text-gray-400 leading-relaxed">
                  {f.desc}
                </p>
              </div>
            ))}

          </div>

        </div>
      </section>

      {/* ================= INTERACTIVE SUPPORTED BLOCKCHAINS GRID ================= */}
      <section className="py-24 relative z-20 border-t border-white/[0.04]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 items-center">
            
            {/* Left copy */}
            <div className="lg:col-span-5 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0B0B0D] border border-white/[0.06] text-xs font-semibold text-brand-cyan mb-4 uppercase tracking-widest">
                <Globe className="w-3.5 h-3.5 text-brand-cyan" />
                <span>Multi-Chain Sovereignty</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-black tracking-tight mb-6 leading-tight">
                Native Multi-Chain <br />
                SaaS Infrastructure
              </h2>
              <p className="text-gray-400 text-sm sm:text-base leading-relaxed mb-8">
                Say goodbye to single-chain bottlenecks. CryptoX integrates natively with elite high-performance ecosystems so you can deposit, swap, and route liquid assets under any protocol.
              </p>

              {/* Active blockchain inspector display */}
              <div className="p-6 rounded-2xl glass-card border-brand-teal/20 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-brand-teal/5 rounded-full blur-xl pointer-events-none" />
                <div className="flex items-center justify-between mb-4 border-b border-white/[0.06] pb-3">
                  <span className="text-sm font-black text-white">{activeBlockchain} Ecosystem</span>
                  <span className="text-[10px] text-brand-teal font-mono tracking-widest uppercase">Inspect metrics</span>
                </div>
                <p className="text-xs text-gray-300 leading-relaxed mb-4">
                  {blockchainDetails[activeBlockchain as keyof typeof blockchainDetails]?.text}
                </p>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                    <p className="text-[9px] text-gray-500 uppercase tracking-wider font-mono">Max TPS</p>
                    <p className="text-xs font-extrabold text-white mt-1">
                      {blockchainDetails[activeBlockchain as keyof typeof blockchainDetails]?.tps}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                    <p className="text-[9px] text-gray-500 uppercase tracking-wider font-mono">Avg Fee</p>
                    <p className="text-xs font-extrabold text-brand-teal mt-1">
                      {blockchainDetails[activeBlockchain as keyof typeof blockchainDetails]?.fee}
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/[0.02] border border-white/5">
                    <p className="text-[9px] text-gray-500 uppercase tracking-wider font-mono">Block Time</p>
                    <p className="text-xs font-extrabold text-white mt-1">
                      {blockchainDetails[activeBlockchain as keyof typeof blockchainDetails]?.time}
                    </p>
                  </div>
                </div>
              </div>

            </div>

            {/* Right grid */}
            <div className="lg:col-span-7">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {[
                  { name: 'Solana', desc: 'Monolithic ultra speed', ticker: 'SOL', color: '#00FFB2' },
                  { name: 'Ethereum', desc: 'Smart Contract Standard', ticker: 'ETH', color: '#00B8FF' },
                  { name: 'Bitcoin', desc: 'Digital Gold Standard', ticker: 'BTC', color: '#F7931A' },
                  { name: 'BNB', desc: 'High-throughput retail', ticker: 'BNB', color: '#F3BA2F' },
                  { name: 'Polygon', desc: 'Ethereum Aggregator', ticker: 'POL', color: '#8247E5' },
                  { name: 'Arbitrum', desc: 'Optimistic rollup gold', ticker: 'ARB', color: '#28A0F0' },
                  { name: 'Avalanche', desc: 'Consensus subnet network', ticker: 'AVAX', color: '#E84142' },
                  { name: 'Optimism', desc: 'EVM rollup layer', ticker: 'OP', color: '#FF0420' }
                ].map((chain, i) => (
                  <div
                    key={i}
                    onClick={() => {
                      if (blockchainDetails[chain.name as keyof typeof blockchainDetails]) {
                        setActiveBlockchain(chain.name);
                        addNotification('success', `Switched inspector to evaluate ${chain.name} layer details.`);
                      } else {
                        addNotification('info', `${chain.name} integration details are pre-loaded in our developer API schemas.`);
                      }
                    }}
                    className={`p-5 rounded-2xl cursor-pointer text-left transition-all duration-300 flex flex-col justify-between h-36 ${
                      activeBlockchain === chain.name 
                        ? 'bg-brand-teal/[0.03] border-brand-teal/30 shadow-[0_0_20px_rgba(0,229,195,0.08)]' 
                        : 'glass-card border-white/5 hover:border-brand-teal/20 hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center font-bold text-xs" style={{ color: chain.color }}>
                        {chain.ticker[0]}
                      </div>
                      <ArrowUpRight className="w-3.5 h-3.5 text-gray-500 hover:text-white" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-white block">{chain.name}</h4>
                      <p className="text-[10px] text-gray-500 mt-1 truncate">{chain.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* ================= WHY CHOOSE US ================= */}
      <section id="why-choose-us" className="py-24 bg-[#0B0B0D]/50 relative z-20 border-t border-white/[0.04]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-20">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black border border-white/[0.06] text-xs font-semibold text-brand-teal mb-4 uppercase tracking-widest">
              <Award className="w-3.5 h-3.5" />
              <span>Why CryptoX</span>
            </div>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight mb-4">
              Institutional Core Values
            </h2>
            <p className="text-gray-400 text-base sm:text-lg">
              We leverage modern technology arrays to design secure environment bounds that keep capital fluid.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { title: 'Military-grade Security', desc: 'Strict multi-party computation and cold-vault backup nodes.', icon: Lock },
              { title: 'Sub-second Speed', desc: 'Sub-millisecond API responses and concurrent route optimization.', icon: Zap },
              { title: 'AI Market Intelligence', desc: 'Predictive neural algorithms filtering background sentiment feeds.', icon: Cpu },
              { title: 'Zero Spill Fees', desc: 'No unnotified transaction margins. Complete structural parity.', icon: Percent }
            ].map((item, idx) => (
              <div key={idx} className="p-8 rounded-2xl glass-card border-white/5 text-left flex flex-col justify-between h-64">
                <div className="w-10 h-10 rounded-lg bg-brand-teal/10 flex items-center justify-center">
                  <item.icon className="w-5 h-5 text-brand-teal" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white mb-2">{item.title}</h3>
                  <p className="text-xs text-gray-400 leading-relaxed">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* ================= HOW IT WORKS ================= */}
      <section className="py-24 relative z-20 border-t border-white/[0.04]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-20">
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight mb-4">
              How It Works
            </h2>
            <p className="text-gray-400 text-base sm:text-lg">
              Four structured operations separating you from complete multi-chain trading dominance.
            </p>
          </div>

          {/* Steps Timeline Grid */}
          <div className="relative">
            {/* Timeline connection line desktop */}
            <div className="hidden lg:block absolute top-[28%] left-[10%] right-[10%] h-[1px] bg-gradient-to-r from-brand-teal/20 via-brand-cyan/25 to-brand-teal/20 z-0" />

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-12 lg:gap-8 relative z-10">
              {[
                { step: '01', title: 'Create Account', desc: 'Register credentials in under 2 minutes. Secure MFA codes.', icon: User },
                { step: '02', title: 'Verify Identity', desc: 'Fast automated KYC checks verifying key entities natively.', icon: Check },
                { step: '03', title: 'Deposit Crypto', desc: 'Fund secure multi-party vaults via major block vectors.', icon: Plus },
                { step: '04', title: 'Start Trading', desc: 'Leverage our premium terminal arrays to trigger strategies.', icon: Play }
              ].map((step, i) => (
                <div key={i} className="text-center flex flex-col items-center group">
                  
                  {/* Step bubble */}
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#0B0B0D] to-[#141418] border border-white/10 flex items-center justify-center mb-6 group-hover:border-brand-teal/40 transition-all duration-300 relative">
                    <div className="absolute inset-[1px] rounded-[15px] bg-[#050505] flex items-center justify-center font-bold font-mono text-sm text-brand-teal">
                      {step.step}
                    </div>
                  </div>

                  <h3 className="text-lg font-bold text-white mb-2">{step.title}</h3>
                  <p className="text-xs text-gray-400 leading-relaxed max-w-[200px]">
                    {step.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>

        </div>
      </section>

      {/* ================= TESTIMONIALS ================= */}
      <section className="py-24 bg-black/40 relative z-20 border-t border-white/[0.04]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight mb-4">
              Trader Feedback
            </h2>
            <p className="text-gray-400 text-base sm:text-lg">
              See how elite quantitative fund operators and casual retail builders master cycles with our tooling.
            </p>
          </div>

          {/* Testimonial slider view */}
          <div className="max-w-3xl mx-auto relative px-4">
            
            <AnimatePresence mode="wait">
              <motion.div
                key={testimonialIndex}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.4 }}
                className="glass-card rounded-2xl p-8 sm:p-12 border-white/10 relative text-left"
              >
                {/* Visual quote accent */}
                <span className="absolute top-6 right-8 text-7xl font-serif text-brand-teal/10 pointer-events-none select-none">“</span>
                
                {/* ROI Badge */}
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-bold font-mono mb-6">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>{[ '+312% ROI', 'Institutional Grade', '+188% YTD' ][testimonialIndex]}</span>
                </div>

                <p className="text-base sm:text-xl text-gray-300 leading-relaxed mb-8 italic">
                  &ldquo;
                  {[
                    "CryptoX's AI trading signals have completely transformed my portfolio management strategy. The latency is practically non-existent, and having multi-chain access in one dark sleek terminal is unmatched.",
                    "The matching engine handles massive volume bounds flawlessly. Sub-millisecond execution guarantees my limit bounds trigger exactly when volatility peaks.",
                    "I spent months looking for a terminal with high-fidelity charts and responsive order books. CryptoX integrates both beautifully while protecting my private API schemas."
                  ][testimonialIndex]}
                  &rdquo;
                </p>

                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-brand-cyan/20 flex items-center justify-center text-sm font-black text-brand-cyan">
                    {['SK', 'MC', 'ER'][testimonialIndex]}
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-white">
                      {['Sarah Jenkins', 'Marcus Chen', 'Elena Rostova'][testimonialIndex]}
                    </h4>
                    <p className="text-[11px] text-gray-500 uppercase tracking-wider font-mono">
                      {['Quantitative Analyst', 'DeFi Vault Lead', 'Independent Trader'][testimonialIndex]}
                    </p>
                  </div>
                </div>

              </motion.div>
            </AnimatePresence>

            {/* Slider Dots */}
            <div className="flex justify-center gap-2.5 mt-8">
              {[0, 1, 2].map((idx) => (
                <button
                  key={idx}
                  onClick={() => setTestimonialIndex(idx)}
                  className={`w-2.5 h-2.5 rounded-full transition-all duration-300 ${
                    testimonialIndex === idx ? 'bg-brand-teal w-6' : 'bg-white/10'
                  }`}
                />
              ))}
            </div>

          </div>

        </div>
      </section>

      {/* ================= FAQ SECTION ================= */}
      <section id="faq" className="py-24 relative z-20 border-t border-white/[0.04]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          
          <div className="text-center max-w-3xl mx-auto mb-16">
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight mb-4">
              Frequently Asked Questions
            </h2>
            <p className="text-gray-400 text-base">
              Got questions? We have clear answers explaining our operational security boundaries.
            </p>
          </div>

          <div className="space-y-4">
            {[
              {
                q: 'Is CryptoX secure for capital storage?',
                a: 'Yes, completely. CryptoX utilizes multi-party computation (MPC) protocols alongside institutional cold-vault storage partners to separate private keys. No single entity ever possesses full coordinate keys, mitigating traditional single-point-of-failure vulnerabilities.'
              },
              {
                q: 'What are the maker and taker fees?',
                a: 'CryptoX features some of the lowest structures in the SaaS space. Our default maker tier sits at 0.01% with taker matching set at 0.02%. Volume discounts apply automatically as you complete larger monthly bounds.'
              },
              {
                q: 'How do the AI Trading Signals formulate advice?',
                a: 'Our algorithmic model evaluates decentralized order book depth, social sentiment vectors, and historical resistance models in real-time. Signals are generated as informational markers inside the dashboard preview panel.'
              },
              {
                q: 'Can I connect other external wallets?',
                a: 'Yes, our multi-chain integration standard allows seamless connections with Metamask, Phantom, WalletConnect, and hardware vectors natively.'
              }
            ].map((faq, idx) => {
              const isOpen = activeFaq === idx;
              return (
                <div 
                  key={idx} 
                  className="rounded-2xl bg-[#0B0B0D] border border-white/[0.06] overflow-hidden transition-all duration-300"
                >
                  <button
                    onClick={() => setActiveFaq(isOpen ? null : idx)}
                    className="w-full p-6 flex items-center justify-between text-left font-bold text-white hover:text-brand-teal transition-colors"
                  >
                    <span className="text-base sm:text-lg pr-4">{faq.q}</span>
                    <span className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center shrink-0">
                      {isOpen ? <Minus className="w-4 h-4 text-brand-teal" /> : <Plus className="w-4 h-4" />}
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: 'easeInOut' }}
                      >
                        <div className="p-6 pt-0 text-sm text-gray-400 leading-relaxed border-t border-white/[0.04]">
                          {faq.a}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>

        </div>
      </section>

      {/* ================= CTA CONVERSION SECTION ================= */}
      <section className="py-24 relative z-20 border-t border-white/[0.04] overflow-hidden">
        
        {/* Core lighting background */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[300px] bg-brand-teal/10 blur-[130px] rounded-full pointer-events-none" />

        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="glass-card rounded-[32px] p-8 sm:p-16 border-white/10 text-center relative overflow-hidden shadow-2xl">
            <div className="absolute inset-0 bg-gradient-to-b from-transparent via-black/40 to-black/80 pointer-events-none" />
            
            <div className="relative z-10 max-w-2xl mx-auto">
              <h2 className="text-3xl sm:text-5xl font-black tracking-tight mb-6">
                Ready To Master <br />
                Your Crypto Journey?
              </h2>
              <p className="text-gray-400 text-sm sm:text-base leading-relaxed mb-10">
                Unlock your institutional dashboard today. Deposit, convert, swap, and analyze trades with unmatched speed and complete safety.
              </p>

              <div className="flex flex-col sm:flex-row justify-center items-stretch sm:items-center gap-4">
                <button
                  onClick={() => {
                    const el = document.getElementById('trading');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="px-8 py-4 rounded-xl font-bold bg-gradient-to-r from-brand-teal to-brand-cyan text-black hover:opacity-95 transition-all duration-300 hover:shadow-[0_0_25px_rgba(0,229,195,0.4)] cursor-pointer"
                >
                  Start Trading Now
                </button>
                <button
                  onClick={() => addNotification('info', 'Developer API documentation is accessible via our corporate dashboard.')}
                  className="px-8 py-4 rounded-xl font-bold text-white border border-white/10 hover:border-brand-teal/30 hover:bg-white/[0.02] transition-colors"
                >
                  Read API Docs
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= FOOTER ================= */}
      <footer className="border-t border-white/[0.06] bg-black/80 relative z-20 pt-16 pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="grid grid-cols-1 md:grid-cols-12 gap-12 pb-12 border-b border-white/[0.06]">
            
            {/* Logo/Newsletter (4 cols) */}
            <div className="md:col-span-4 flex flex-col items-start text-left">
              <div className="flex items-center gap-2.5 mb-6">
                <div className="w-8 h-8 rounded-lg bg-brand-teal/10 flex items-center justify-center border border-brand-teal/20">
                  <span className="font-extrabold text-brand-teal text-sm font-mono">X</span>
                </div>
                <span className="text-lg font-bold tracking-wider text-white">CryptoX</span>
              </div>
              <p className="text-xs text-gray-500 leading-relaxed mb-6 max-w-sm">
                CryptoX is a secure SaaS platform providing simulated institutional cryptocurrency analytics. All mock trades are stored in local sandbox instances.
              </p>

              {/* Newsletter subscription form */}
              <div className="w-full max-w-xs">
                <label className="text-[10px] uppercase tracking-wider font-bold text-gray-400 block mb-2">Subscribe to Newsletters</label>
                <form 
                  onSubmit={(e) => {
                    e.preventDefault();
                    addNotification('success', 'Successfully subscribed to the weekly CryptoX Analytics newsletter!');
                  }}
                  className="flex gap-2"
                >
                  <input 
                    type="email" 
                    required
                    placeholder="name@domain.com"
                    className="rounded-xl bg-white/5 border border-white/10 text-xs text-white px-3 py-2 w-full focus:border-brand-teal/50"
                  />
                  <button type="submit" className="p-2 bg-brand-teal rounded-xl text-black hover:opacity-90">
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>

            {/* Navigation Lists (8 cols) */}
            <div className="md:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-8 text-left">
              
              <div>
                <h5 className="text-xs font-bold uppercase tracking-widest text-white mb-4">Products</h5>
                <ul className="space-y-2.5 text-xs text-gray-400">
                  <li><a href="#trading" className="hover:text-brand-teal">Spot Trading</a></li>
                  <li><a href="#trading" className="hover:text-brand-teal">Futures Arena</a></li>
                  <li><a href="#markets" className="hover:text-brand-teal">Markets Tape</a></li>
                  <li><a href="#why-choose-us" className="hover:text-brand-teal">AI Analytics</a></li>
                </ul>
              </div>

              <div>
                <h5 className="text-xs font-bold uppercase tracking-widest text-white mb-4">Resources</h5>
                <ul className="space-y-2.5 text-xs text-gray-400">
                  <li><button onClick={() => addNotification('info', 'Developer API documentation is configured for institutional endpoints.')} className="hover:text-brand-teal text-left">API Documentation</button></li>
                  <li><button onClick={() => addNotification('info', 'Status center reports 100% operational throughput.')} className="hover:text-brand-teal text-left">Status Updates</button></li>
                  <li><button onClick={() => addNotification('info', 'Whitepaper overview is currently locked to pre-register members.')} className="hover:text-brand-teal text-left">Whitepapers</button></li>
                  <li><button onClick={() => addNotification('info', 'Help resources are available 24/7.')} className="hover:text-brand-teal text-left">Support Center</button></li>
                </ul>
              </div>

              <div>
                <h5 className="text-xs font-bold uppercase tracking-widest text-white mb-4">Company</h5>
                <ul className="space-y-2.5 text-xs text-gray-400">
                  <li><button onClick={() => addNotification('info', 'Corporate board lists 15 active nodes.')} className="hover:text-brand-teal text-left">About Us</button></li>
                  <li><button onClick={() => addNotification('info', 'Hiring nodes: 3 active roles open.')} className="hover:text-brand-teal text-left">Careers</button></li>
                  <li><button onClick={() => addNotification('info', 'Press releases are published weekly.')} className="hover:text-brand-teal text-left">Press Kits</button></li>
                  <li><button onClick={() => addNotification('info', 'Contact details: support@cryptox-saas.io')} className="hover:text-brand-teal text-left">Contact Us</button></li>
                </ul>
              </div>

              <div>
                <h5 className="text-xs font-bold uppercase tracking-widest text-white mb-4">Legal</h5>
                <ul className="space-y-2.5 text-xs text-gray-400">
                  <li><button onClick={() => addNotification('info', 'Terms of Service: fully compliant with modern SaaS rules.')} className="hover:text-brand-teal text-left">Terms of Service</button></li>
                  <li><button onClick={() => addNotification('info', 'Privacy Policy: 100% encrypted offline data logs.')} className="hover:text-brand-teal text-left">Privacy Policy</button></li>
                  <li><button onClick={() => addNotification('info', 'Cookie preferences are managed client-side.')} className="hover:text-brand-teal text-left">Cookie Settings</button></li>
                  <li><button onClick={() => addNotification('info', 'Disclaimers: simulated environment only.')} className="hover:text-brand-teal text-left">Risk Disclaimer</button></li>
                </ul>
              </div>

            </div>

          </div>

          {/* Socials & Copyright */}
          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-500 text-left">
            <p>© {new Date().getFullYear()} CryptoX Technologies Inc. All rights reserved.</p>
            <div className="flex gap-4">
              <span className="hover:text-white cursor-pointer font-bold">Twitter</span>
              <span className="hover:text-white cursor-pointer font-bold">Telegram</span>
              <span className="hover:text-white cursor-pointer font-bold">Discord</span>
              <span className="hover:text-white cursor-pointer font-bold">GitHub</span>
            </div>
          </div>

        </div>
      </footer>

    </div>
  );
}
