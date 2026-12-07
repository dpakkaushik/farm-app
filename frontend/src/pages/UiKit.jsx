import React, { useState, useEffect } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Plus, Receipt, Bell, Filter, Users, HardHat } from 'lucide-react'
import FilterSheet, { AppliedChips } from '../components/FilterSheet'
import AddButton from '../components/AddButton'
import FilterSelect from '../components/FilterSelect'
import RegisterCard from '../components/RegisterCard'
import TaskCalendar from './today/TaskCalendar'
import { useAppStore } from '../store'
import { useAuthStore } from '../store/auth'
import { useTreeStore } from '../store/trees'
import Today from './Today'
import Harvest from './Harvest'
import ResourcesPage from './ResourcesPage'
import Media from './Media'
import Admin from './Admin'
import Labour from './Labour'
import Livestock from './Livestock'
import LedgerPage from './LedgerPage'
import Trees from './Trees'
import Field from './Field'
import { machineFuelSource } from './Assets'
import { PnlTab, ExpensesTab } from './LedgerPage'
import PlotDrawScreen from '../components/PlotDrawScreen'
import TopBar from '../components/TopBar'
import PullIndicator from '../components/PullIndicator'
import usePullToRefresh from '../hooks/usePullToRefresh'

// ── DEV-ONLY visual harness (/uikit) ────────────────────────────────────────
// Not reachable in a production build (App.jsx gates it on import.meta.env.DEV).
//
// It exists so a UI change can be LOOKED at without a login and without
// touching live data: the real page components are rendered over a store seeded
// with the made-up rows below. Nothing here talks to Supabase — network calls
// the pages make on mount simply fail, which is what the empty states are for.
//
//   /uikit            component gallery
//   /uikit?screen=today | harvest | resources | media
const TODAY = new Date()
const d = (n) => {
  const x = new Date(TODAY); x.setDate(x.getDate() + n)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}
const TODAY_STR = d(0)

// Corners near the real farm, so the Field screen draws them on the map.
const sq = (lng, lat, w = 0.0012, h = 0.0009) => ({
  point_a_lng: lng, point_a_lat: lat + h, point_b_lng: lng + w, point_b_lat: lat + h,
  point_c_lng: lng + w, point_c_lat: lat, point_d_lng: lng, point_d_lat: lat,
})
const PLOTS = [
  { id: 'p1', name: 'Plot E1', area_acres: 4.5, soil_type: 'loamy', water_source: 'borewell', ...sq(80.4840, 28.5070) },
  { id: 'p2', name: 'Plot F',  area_acres: 6,   soil_type: 'clay',  water_source: 'canal',    ...sq(80.4855, 28.5070, 0.0016, 0.0011) },
  { id: 'p3', name: 'Back field', area_acres: 3.2, soil_type: 'sandy', water_source: 'borewell', ...sq(80.4840, 28.5058) },
  { id: 'p4', name: 'Plot K',  area_acres: 2.4, soil_type: 'loamy', water_source: 'rainfed',  ...sq(80.4855, 28.5058) },
  { id: 'p5', name: 'New corner', area_acres: 1.5, soil_type: 'loamy', water_source: 'borewell' },
]

const CROPS = [
  { id: 'c1', name: 'Sugarcane', emoji: '🎋', duration_days: 330, harvest_window_days: 30,
    yield_per_acre: 350, yieldPerAcre: 350, color: '#4FA36B', pricePerQtl: 370, varietyCategory: 'early',
    activities: [{ day: 45, type: 'weeding', label: 'First weeding' }, { day: 90, type: 'fertilizer', label: 'Fertilizer' }] },
  { id: 'c2', name: 'Paddy', emoji: '🌾', duration_days: 120, harvest_window_days: 14,
    yield_per_acre: 25, yieldPerAcre: 25, color: '#D4B44A', pricePerQtl: 2300,
    // Today's calendar: one missed, one due today (sown d(-100))
    activities: [{ day: 20, type: 'irrigation', label: 'Irrigation' }, { day: 97, type: 'weeding', label: 'Second weeding' },
      { day: 100, type: 'fertilizer', label: 'Top dressing' }] },
  { id: 'c3', name: 'Wheat', emoji: '🌾', duration_days: 140, harvest_window_days: 14,
    yield_per_acre: 20, yieldPerAcre: 20, color: '#C98A3A', pricePerQtl: 2400,
    activities: [{ day: 30, type: 'fertilizer', label: 'Top dressing' }, { day: 139, type: 'spray', label: 'Fungicide spray' }] },
]

const CYCLES = [
  { id: 'y1', plotId: 'p1', plotLabel: 'Plot E1', cropId: 'c1', acres: 4.5, sowDate: d(-300), status: 'active',
    millName: 'Palia Mill', growerCode: 'G-4417', openingCost: 125000 },
  { id: 'y2', plotId: 'p2', plotLabel: 'Plot F', cropId: 'c2', acres: 6, sowDate: d(-100), status: 'active' },
  { id: 'y3', plotId: 'p3', plotLabel: 'Back field', cropId: 'c3', acres: 3.2, sowDate: d(-135), status: 'active' },
  { id: 'y4', plotId: 'p2', plotLabel: 'Plot F', cropId: 'c2', acres: 6, sowDate: d(-260), status: 'harvested' },
]

const SESSIONS = [
  { id: 's1', cycleId: 'y4', date: d(-140), qtyQtl: 148, quality: 'A', parchiNumber: '4417', partnerId: null },
]
const SALES = [
  { id: 'sa1', sessionId: 's1', date: d(-138), buyerName: 'Ankur Traders', grossAmount: 340400,
    netAmount: 336000, paymentStatus: 'pending', qtyQtl: 148, ratePerQtl: 2300 },
]

const ITEMS = [
  { id: 'i1', name: 'Urea',  category: 'fertilizer', unit: 'bag', currentStock: 12, costPerUnit: 266, minThreshold: 20 },
  { id: 'i2', name: 'DAP',   category: 'fertilizer', unit: 'bag', currentStock: 40, costPerUnit: 1350, minThreshold: 10 },
  { id: 'i3', name: 'Diesel', category: 'fuel',      unit: 'ltr', currentStock: 0,  costPerUnit: 94,  minThreshold: 100 },
  { id: 'i4', name: 'Paddy seed', category: 'seed',  unit: 'kg',  currentStock: 220, costPerUnit: 42, minThreshold: 0 },
]
const PURCHASES = [
  { id: 'pu1', itemId: 'i1', qty: 40, vendor: 'Ankur Traders', totalCost: 10640, date: d(-9), entryDate: d(-9),
    billId: 'b1', vendorId: 'v1', invoiceNo: '4348', billFileUrl: null, unitPrice: 266 },
  { id: 'pu2', itemId: 'i2', qty: 20, vendor: 'Ankur Traders', totalCost: 27000, date: d(-9), entryDate: d(-9),
    billId: 'b1', vendorId: 'v1', invoiceNo: '4348', billFileUrl: null, unitPrice: 1350 },
  { id: 'pu3', itemId: 'i4', qty: 250, vendor: 'Kisan Seeds', totalCost: 10500, date: d(-40), entryDate: d(-40),
    billId: null, invoiceNo: '77', unitPrice: 42 },
  { id: 'pu4', itemId: 'i3', qty: 50, vendor: 'Palia Fuels', totalCost: 4700, date: TODAY_STR, entryDate: TODAY_STR,
    billId: null, invoiceNo: '9921', unitPrice: 94 },
]
const ISSUES = [
  { id: 'is1', itemId: 'i1', qty: 8, unitCost: 266, totalCost: 2128, date: d(-2), plotId: 'p1',
    plotLabel: 'Plot E1', stage: 'active', purpose: 'Top dressing' },
  { id: 'is2', itemId: 'i4', qty: 30, unitCost: 42, totalCost: 1260, date: d(-6), plotId: 'p2',
    plotLabel: 'Plot F', stage: 'preparation', purpose: 'Sowing' },
  { id: 'is3', itemId: 'i1', qty: 14, unitCost: 266, totalCost: 3724, date: d(-12), plotId: 'p2',
    plotLabel: 'Plot F', stage: 'active', purpose: 'Basal dose' },
  { id: 'is4', itemId: 'i1', qty: 6, unitCost: 266, totalCost: 1596, date: d(-20), plotId: null,
    plotLabel: 'Farm-wide', stage: 'farm_wide', purpose: '' },
  { id: 'is5', itemId: 'i1', qty: 4, unitCost: 266, totalCost: 1064, date: TODAY_STR, plotId: 'p1',
    plotLabel: 'Plot E1', stage: 'active', purpose: 'Top dressing' },
  { id: 'is6', itemId: 'i1', qty: 3, unitCost: 266, totalCost: 798, date: TODAY_STR, plotId: 'p2',
    plotLabel: 'Plot F', stage: 'active', purpose: 'Top dressing' },
]

// A stand-in photo for the register cards and the detail page's hero.
const PHOTO = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
  '<stop offset="0" stop-color="#5d7a3a"/><stop offset="1" stop-color="#c2492f"/></linearGradient></defs>' +
  '<rect width="400" height="300" fill="url(#g)"/><circle cx="120" cy="210" r="48" fill="#222"/><circle cx="300" cy="225" r="32" fill="#222"/>' +
  '<rect x="150" y="120" width="140" height="80" rx="10" fill="#b8352a"/></svg>')

const MACHINERY = [
  { id: 'm1', displayId: 'M-001', name: 'Mahindra 575', type: 'tractor', make: 'Mahindra', model: '575 DI', regNo: 'UP32 AB 1234',
    quantity: 1, requiresDiesel: true, status: 'in_use', purchaseDate: d(-900), purchasePrice: 780000, usefulLife: 10, isActive: true,
    photoUrl: PHOTO, notes: 'Serviced at Palia workshop', billFileUrl: PHOTO, billInvoiceNo: '2231', vendorId: 'v1' },
  { id: 'm2', name: 'Rotavator', type: 'implement', make: 'Shaktiman', quantity: 1, requiresDiesel: false,
    status: 'under_repair', purchaseDate: d(-500), purchasePrice: 145000, isActive: true },
]
// A machine's fuel, in the raw shapes machineFuelSource.load returns — the
// columns its two queries select, embeds included. Mahindra 575 (m1) has
// diesel off the fuel shelf and two pump fills; the ploughing activity below
// (ac4) is its one job, so the list mixes both kinds.
const MACHINE_FUEL = {
  m1: {
    issues: [
      { id: 'fi1', issue_date: d(-1), quantity: 40, total_cost: 3760, unit_cost_at_issue: 94, cost_per_unit: 94,
        purpose: 'Ploughing', plots: { name: 'Plot E1' }, inventory_items: { name: 'Diesel', unit: 'ltr' } },
      { id: 'fi2', issue_date: d(-15), quantity: 25.5, total_cost: null, unit_cost_at_issue: 92, cost_per_unit: 92,
        purpose: 'Trolley haul', plots: null, inventory_items: { name: 'Diesel', unit: 'ltr' } },
    ],
    diesel: [
      { id: 'dl1', fill_date: d(-8), quantity_litres: 30, cost_per_litre: 93.5, total_cost: 2805, purpose: 'Rotavator', plots: { name: 'Plot F' } },
      { id: 'dl2', fill_date: d(-30), quantity_litres: 50, cost_per_litre: 91, total_cost: null, purpose: '', plots: null },
    ],
  },
}

const ASSETS = [
  { id: 'a1', name: 'Trolly', category: 'equipment', quantity: 2, status: 'in_use', location: 'Main shed',
    purchaseDate: d(-700), purchasePrice: 92000, usefulLife: 8, isActive: true },
  { id: 'a2', name: 'Water pump', category: 'appliance', quantity: 1, status: 'spare', location: 'Store',
    purchasePrice: null, purchaseDate: null, isActive: true },
]

const ACTIVITY_TYPES = [
  { id: 'at1', name: 'irrigation', label: 'Irrigation',  emoji: '💧', isSystem: true },
  { id: 'at2', name: 'weeding',    label: 'Weeding',     emoji: '🌿', isSystem: true },
  { id: 'at3', name: 'fertilizer', label: 'Fertilizer',  emoji: '🧪', isSystem: true },
  { id: 'at4', name: 'ploughing',  label: 'Ploughing',   emoji: '🚜', isSystem: true },
  { id: 'at5', name: 'events',     label: 'Events',      emoji: '📅', isSystem: true },
  { id: 'at6', name: 'levelling',  label: 'Land levelling', emoji: '🪣', isSystem: false },
]
const ACTIVITIES = [
  { id: 'ac1', plotId: 'p1', plotLabel: 'Plot E1', type: 'irrigation', date: TODAY_STR, notes: '',
    regularWorkerIds: ['w1', 'w2'], outsideLabourCount: 3, workers: 5 },
  { id: 'ac2', plotId: 'p2', plotLabel: 'Plot F', type: 'irrigation', date: TODAY_STR, notes: '',
    regularWorkerIds: ['w1'], outsideLabourCount: 0, workers: 1 },
  { id: 'ac3', plotId: 'p3', plotLabel: 'Back field', type: 'weeding', date: d(-1), notes: 'Second weeding',
    regularWorkerIds: ['w2'], outsideLabourCount: 2, workers: 3 },
  { id: 'ac4', plotId: 'p1', plotLabel: 'Plot E1', type: 'ploughing', date: d(-3), notes: '',
    regularWorkerIds: [], outsideLabourCount: 0, workers: 0, machineryId: 'm1' },
]

// 1×1 transparent gif — the grid's <img> needs a src that resolves, not a photo.
const PX = 'data:image/gif;base64,R0lGODlhAQABAIAAAP///wAAACH5BAEAAAAALAAAAAABAAEAAAICRAEAOw=='
const MEDIA = [
  { id: 'md1', type: 'photo', plotId: 'p1', plotLabel: 'Plot E1', activity: 'irrigation', date: TODAY_STR,
    caption: 'Channel running full', url: PX, thumbnailUrl: PX, uploadedBy: 'Manager' },
  { id: 'md2', type: 'video', plotId: 'p2', plotLabel: 'Plot F', activity: 'weeding', date: d(-1),
    caption: '', url: PX, thumbnailUrl: PX, duration: '18s', uploadedBy: 'Manager' },
  { id: 'md3', type: 'photo', plotId: 'p3', plotLabel: 'Back field', activity: 'pesticide', date: d(-4),
    caption: 'Spray done', url: PX, thumbnailUrl: PX, uploadedBy: 'Manager' },
]

const WORKERS = [
  { id: 'w1', name: 'Deepak Kumar', isActive: true, subType: 'regular', dailyBaseRate: 400, monthlySalary: 0 },
  { id: 'w2', name: 'Ram Bachan',   isActive: true, subType: 'regular', dailyBaseRate: 400, monthlySalary: 11000 },
]

// A stand-in photo (a soft field-and-sky gradient) so the livestock cards and
// detail page show the photo path, not only the emoji placeholder.
const LIVESTOCK_PHOTO = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">' +
  '<stop offset="0" stop-color="#9cc3e0"/><stop offset="0.55" stop-color="#cfe0c3"/><stop offset="0.56" stop-color="#7d9b4f"/>' +
  '<stop offset="1" stop-color="#4f6b2e"/></linearGradient></defs><rect width="400" height="300" fill="url(#g)"/>' +
  '<ellipse cx="200" cy="190" rx="90" ry="45" fill="#6b4a32"/><circle cx="290" cy="165" r="28" fill="#6b4a32"/></svg>')

const LIVESTOCK = [
  { id: 'l1', tagId: 'C-01', name: 'Ganga', species: 'cow', trackingMode: 'individual', breed: 'Sahiwal', gender: 'female',
    healthStatus: 'healthy', isActive: true, status: 'active', acquisitionType: 'purchased', purchasePrice: 65000, purchaseDate: d(-400),
    dob: d(-1200), plotId: 'p1', notes: 'Gives 8–10 L a day', photoUrl: LIVESTOCK_PHOTO },
  { id: 'l2', tagId: 'B-01', name: 'Kaali', species: 'buffalo', trackingMode: 'individual', breed: 'Murrah', gender: 'female',
    healthStatus: 'sick', isActive: true, status: 'active', acquisitionType: 'born', dob: d(-700) },
  { id: 'l3', tagId: '', name: 'Broiler — Batch 1', species: 'poultry', trackingMode: 'count', currentCount: 120,
    healthStatus: 'healthy', isActive: true, status: 'active', acquisitionType: 'purchased', purchaseDate: d(-40), purchasePrice: 9000 },
  { id: 'l4', tagId: '', name: 'Sheru', species: 'dog', trackingMode: 'individual', gender: 'male',
    healthStatus: 'healthy', isActive: true, status: 'active', acquisitionType: 'born' },
  { id: 'l5', tagId: 'B-02', name: 'Moti', species: 'buffalo', trackingMode: 'individual', breed: 'Murrah', gender: 'male',
    healthStatus: 'healthy', isActive: false, status: 'sold', soldDate: d(-30), acquisitionType: 'purchased', purchasePrice: 40000 },
]
const LIVESTOCK_HEALTH = [
  { id: 'h1', livestockId: 'l1', date: d(-20), healthStatus: 'healthy', symptoms: 'Annual vaccination', treatment: 'FMD + HS', vetName: 'Dr. Ramesh', nextCheckup: d(5), notes: '' },
  { id: 'h2', livestockId: 'l2', date: d(-2), healthStatus: 'sick', symptoms: 'Fever, off feed', treatment: 'Antibiotic course, 5 days', vetName: 'Dr. Ramesh', nextCheckup: d(3), notes: '' },
  { id: 'h3', livestockId: 'l3', date: d(-35), healthStatus: 'healthy', symptoms: 'Ranikhet vaccination', treatment: 'Lasota in water', vetName: '', nextCheckup: d(-4), notes: '' },
  { id: 'h4', livestockId: 'l4', date: d(-90), healthStatus: 'healthy', symptoms: 'Rabies shot', treatment: 'Anti-rabies', vetName: 'Pet clinic', nextCheckup: d(275), notes: '' },
  { id: 'h5', livestockId: 'l2', date: TODAY_STR, healthStatus: 'sick', symptoms: 'Fever, off feed', treatment: 'Antibiotic, day 3', vetName: 'Dr. Ramesh', nextCheckup: d(2), notes: '' },
]
const LIVESTOCK_COUNTS = [
  { id: 'c1', livestockId: 'l3', date: d(-40), changeType: 'add', reason: 'purchased', quantity: 130, notes: '' },
  { id: 'c2', livestockId: 'l3', date: d(-12), changeType: 'reduce', reason: 'dead', quantity: 4, notes: 'heat' },
  { id: 'c3', livestockId: 'l3', date: d(-3), changeType: 'reduce', reason: 'sold', quantity: 6, notes: '' },
]

// Trees live in their own store and load themselves from Supabase on mount —
// so the harness seeds it and swaps load() for a no-op.
const TREES = {
  species: [
    { id: 'ts1', nameLocal: 'Aam', nameEn: 'Mango', purpose: 'fruit', notes: '', photoPath: null, photoUrl: null },
    { id: 'ts2', nameLocal: 'Amrood', nameEn: 'Guava', purpose: 'fruit', notes: '', photoPath: null, photoUrl: null },
    { id: 'ts3', nameLocal: 'Sheesham', nameEn: 'Indian rosewood', purpose: 'timber', notes: '', photoPath: null, photoUrl: null },
    { id: 'ts4', nameLocal: 'सफेदा', nameEn: 'Safeda', purpose: 'timber', notes: '', photoPath: null, photoUrl: null },
    { id: 'ts5', nameLocal: 'Nimbu', nameEn: 'Lemon', purpose: 'fruit', notes: '', photoPath: null, photoUrl: null },
  ],
  plantings: [
    { id: 'tp1', speciesId: 'ts1', plantedOn: '2019-07-01', locationType: 'plot', plotId: 'p1', plotName: 'Plot E1', boundarySides: [], geoPoints: null, count: 42, notes: '' },
    { id: 'tp2', speciesId: 'ts2', plantedOn: null, locationType: 'boundary', plotId: 'p2', plotName: 'Plot F', boundarySides: ['north', 'east'], geoPoints: null, count: 18, notes: '' },
    { id: 'tp3', speciesId: 'ts3', plantedOn: null, locationType: 'boundary', plotId: 'p3', plotName: 'Back field', boundarySides: ['west'], geoPoints: null, count: 25, notes: '' },
    { id: 'tp4', speciesId: 'ts4', plantedOn: '2021-02-10', locationType: 'boundary', plotId: 'p1', plotName: 'Plot E1', boundarySides: ['north', 'west'], geoPoints: null, count: 120, notes: '' },
    { id: 'tp5', speciesId: 'ts5', plantedOn: null, locationType: 'plot', plotId: 'p1', plotName: 'Plot E1', boundarySides: [], geoPoints: null, count: 8, notes: '' },
  ],
  countLogs: [],
  revenue: [
    { id: 'tr1', revenueType: 'fruit_lease', seasonYear: 2026, buyerId: null, buyerName: 'Ramesh thekedar', agreementDate: d(-60),
      startDate: d(-60), endDate: d(30), amount: 85000, paymentStatus: 'partial', amountReceived: 40000, paymentDate: d(-50),
      attachmentPath: null, notes: '', plantingIds: ['tp1'] },
  ],
  loaded: true, loading: false, load: async () => {},
}

// ── The Ledger's own slices ─────────────────────────────────────────────────
// loadLedgerData / loadCropPnl are stubbed below, so these survive the page's
// mount. The cash book is generated oldest → newest with real running figures
// (farm-level and per account), the shape v_cash_book hands back.
const LEDGER_ACCOUNTS = [
  { id: 'ac0', name: 'Cash in hand', type: 'cash' },
  { id: 'ac1', name: 'Punjab & Sind — Vipul Nanda', partner_id: 'pa1', type: 'bank' },
  { id: 'ac2', name: 'UP Gramin (joint)', partner_id: 'pa1', type: 'bank' },
  { id: 'ac3', name: 'SBI — Puneet Nanda', partner_id: 'pa2', type: 'bank' },
]
const CASH_BOOK = (() => {
  const raw = [
    [-110, 'ac0', 'in',  11979, 'Opening cash'],
    [-110, 'ac1', 'in',  39405, 'Opening balance'],
    [-100, 'ac0', 'out', 6520,  'Spraying — 7 plots · 163 tanks @ ₹40'],
    [-90,  'ac0', 'in',  5000,  'Recovered from Deepak Kumar'],
    [-60,  'ac1', 'out', 21000, 'Ankur Traders — Bill 4703'],
    [-40,  'ac2', 'in',  6000,  'Cane payment — Parchi 4417'],
    [-20,  'ac3', 'out', 2500,  'Diesel for tractor'],
    [-10,  'ac0', 'out', 9210,  'Salary — Ram Bachan (Nov)'],
    [-3,   'ac0', 'in',  3000,  'Moved from bank'],
  ]
  let run = 0
  const acct = {}
  return raw.map(([n, account_id, direction, amount, particulars], i) => {
    const s = direction === 'in' ? amount : -amount
    run += s
    acct[account_id] = (acct[account_id] || 0) + s
    return {
      id: `cb${i}`, entry_date: d(n), account_id, direction, amount, particulars,
      account_name: LEDGER_ACCOUNTS.find(a => a.id === account_id).name,
      receipt_amount: direction === 'in' ? amount : 0, payment_amount: direction === 'out' ? amount : 0,
      running_balance: run, account_running_balance: acct[account_id],
    }
  })
})()
const LEDGER = {
  loadLedgerData: async () => {}, loadCropPnl: async () => {},
  accounts: LEDGER_ACCOUNTS,
  cashBook: CASH_BOOK,
  incomeLedger: [
    { source_type: 'crop', entry_date: d(-138), description: 'Paddy — Plot F · 148 qtl', buyer_name: 'Ankur Traders', amount: 336000, amount_received: 200000, payment_status: 'partial' },
    { source_type: 'crop', entry_date: d(-40), description: 'Sugarcane — Parchi 4417', buyer_name: 'Bajaj Hindusthan Sugar Mill', amount: 6000, amount_received: 6000, payment_status: 'paid' },
    { source_type: 'tree', entry_date: d(-60), description: 'Fruit lease — Mango', buyer_name: 'Ramesh thekedar', amount: 85000, amount_received: 40000, payment_status: 'partial' },
    { source_type: 'livestock', entry_date: d(-3), description: 'Milk — 40 litres', buyer_name: 'Parag Dairy', amount: 2400, amount_received: 2400, payment_status: 'paid' },
    { source_type: 'crop_residual', entry_date: d(-25), description: 'Paddy straw', buyer_name: '', amount: 4500, amount_received: 0, payment_status: 'pending' },
  ],
  expenseLedger: [
    { id: 'pu1', entry_date: d(-9), description: 'Purchase from Ankur Traders', amount: 10640, expense_type: 'vendor_purchase', is_paid: false },
    { id: 'pu2', entry_date: d(-9), description: 'Purchase from Ankur Traders', amount: 27000, expense_type: 'vendor_purchase', is_paid: false },
    { id: 'lb1', entry_date: d(-100), description: 'Spraying — 163 tanks @ ₹40', amount: 6520, expense_type: 'labour', category: 'labour', is_paid: true, paid_date: d(-100), payment_mode: 'cash' },
    { id: 'lb2', entry_date: d(-6), description: 'Weeding — 12 labourers', amount: 4800, expense_type: 'labour', category: 'labour', is_paid: false },
    { id: 'e1', entry_date: d(-20), description: 'Diesel for tractor', amount: 2500, expense_type: 'farm_expense', category: 'farm_expense', is_paid: true, paid_date: d(-20), payment_mode: 'bank' },
    { id: 'e2', entry_date: d(-4), description: 'Medicine', amount: 900, expense_type: 'farm_expense', category: 'farm_expense', is_paid: false },
  ],
  monthlySummary: [
    { month: `${d(0).slice(0, 7)}-01`, total_income: 2400, total_expenses: 13440, net_profit: -11040 },
    { month: `${d(-30).slice(0, 7)}-01`, total_income: 6000, total_expenses: 9210, net_profit: -3210 },
    { month: `${d(-60).slice(0, 7)}-01`, total_income: 85000, total_expenses: 21000, net_profit: 64000 },
  ],
  cropPnl: [
    { cycle_id: 'y1', plot_name: 'Plot E1', crop_name: 'Sugarcane', season: 'kharif_2025', cycle_status: 'active', acres: 4.5, sow_date: d(-300), total_cost: 159109, opening_cost: 125000, revenue: 0, expected_revenue: 2516150, margin_pct: 0, expected_margin_pct: 93.7 },
    { cycle_id: 'y2', plot_name: 'Plot F', crop_name: 'Paddy', season: 'kharif_2026', cycle_status: 'active', acres: 6, sow_date: d(-100), total_cost: 18539, opening_cost: 0, revenue: 0, expected_revenue: 345000, margin_pct: 0, expected_margin_pct: 94.6 },
    { cycle_id: 'y3', plot_name: 'Back field', crop_name: 'Wheat', season: 'rabi_2026', cycle_status: 'active', acres: 3.2, sow_date: d(-135), total_cost: 22400, opening_cost: 0, revenue: 0, expected_revenue: 153600, margin_pct: 0, expected_margin_pct: 85.4 },
    { cycle_id: 'y4', plot_name: 'Plot F', crop_name: 'Paddy', season: 'kharif_2025', cycle_status: 'harvested', acres: 6, sow_date: d(-260), total_cost: 125868, opening_cost: 0, revenue: 336000, expected_revenue: 345000, margin_pct: 62.5, expected_margin_pct: 63.5 },
  ],
  livestockPnl: [
    { animal_name: 'Ganga', species: 'cow', total_cost: 3800, total_revenue: 2400, profit_loss: -1400 },
    { animal_name: 'Kaali', species: 'buffalo', total_cost: 1200, total_revenue: 0, profit_loss: -1200 },
    { animal_name: 'Broiler — Batch 1', species: 'poultry', total_cost: 5116, total_revenue: 0, profit_loss: -5116 },
    { animal_name: 'Sheru', species: 'dog', total_cost: 900, total_revenue: 0, profit_loss: -900 },
  ],
  salaryDues: [
    { labourer_id: 'w1', name: 'Deepak Kumar', sub_type: 'regular', status: 'active', opening_balance: -13933, total_earned: 0, total_advances: -5000, total_paid: 0, balance_due: -8933 },
    { labourer_id: 'w2', name: 'Ram Bachan', sub_type: 'regular', status: 'active', opening_balance: -1790, total_earned: 11786, total_advances: 0, total_paid: 9210, balance_due: 786 },
    { labourer_id: 'w3', name: 'Harinder', sub_type: 'permanent', status: 'active', opening_balance: 3080, total_earned: 10000, total_advances: 0, total_paid: 10000, balance_due: 3080 },
  ],
  salaryAccrual: [],
  vendorBalances: [
    { vendor_id: 'v1', vendor_name: 'Ankur Traders', balance_due: 66640, opening_balance: 50000, total_purchased: 37640, total_paid: 21000 },
    { vendor_id: 'v2', vendor_name: 'Palia Fuels',   balance_due: 0,     opening_balance: 0,     total_purchased: 0,     total_paid: 0 },
    { vendor_id: 'v3', vendor_name: 'Kisan Seeds',   balance_due: 4200,  opening_balance: 4200,  total_purchased: 0,     total_paid: 0 },
  ],
  vendorPayments: [{ id: 'vp1', vendor_id: 'v1', amount: 21000, payment_date: d(-60), payment_mode: 'bank_transfer', vendors: { name: 'Ankur Traders' } }],
  // vp1 was paid on account: it settles no bill, so the opening and bill 4348
  // both stay open and the Pay Vendor modal has two rows to tick.
  vendorAllocations: [{ id: 'va1', payment_id: 'vp1', target: 'on_account', bill_id: null, amount: 21000 }],
  capitalPurchases: [], ownerCashEntries: [], expensePayments: [],
  bills: [{ id: 'b1', vendor_id: 'v1', invoice_number: '4348', bill_date: d(-9), total_amount: 37640 }],
  loadVendors: async () => {},
}

const FIXTURE = {
  ...LEDGER,
  plots: PLOTS, cropMaster: CROPS, cropCycles: CYCLES,
  inventoryMaster: ITEMS, purchases: PURCHASES, issues: ISSUES,
  activities: ACTIVITIES, activityTypes: ACTIVITY_TYPES,
  machineryMaster: MACHINERY, farmAssets: ASSETS,
  harvestSessions: SESSIONS, sales: SALES,
  mediaItems: MEDIA, regularLabourers: WORKERS, permanentStaff: [],
  buyers: [
    { id: 'b1', name: 'Ankur Traders', isActive: true, type: 'trader', buys: ['paddy', 'wheat'], address: 'Palia Kalan', contact: '98765 43210', openingBalance: 12000 },
    { id: 'b2', name: 'Bajaj Hindusthan Sugar Mill', isActive: true, type: 'mill', buys: ['sugarcane'], address: 'Palia', contact: '' },
    { id: 'b3', name: 'Parag Dairy', isActive: true, type: 'dairy', buys: ['dairy'], address: 'Lakhimpur', contact: '05872 123456' },
  ],
  partners: [{ id: 'pa1', name: 'Vipul Nanda' }, { id: 'pa2', name: 'Puneet Nanda' }, { id: 'pa3', name: 'Sai Kiran Nanda' }],
  // accounts and cashBook come from LEDGER above — its per-account running
  // figures land where Partners read them (ac1 18,405 · ac2 6,000 · ac3 −2,500).
  loadAccountBalances: async () => {},
  vendors: [
    { id: 'v1', name: 'Ankur Traders', category: 'seed_fertilizer', phone: '98390 11223', address: 'Palia Kalan', credit_days: 30, is_active: true, opening_balance: 50000, opening_balance_date: d(-130) },
    { id: 'v2', name: 'Palia Fuels',   category: 'fuel',            phone: '',            address: 'Palia',       credit_days: 0,  is_active: true, opening_balance: 0 },
    { id: 'v3', name: 'Kisan Seeds',   category: 'seed_fertilizer', phone: '05872 22110', address: 'Lakhimpur',   credit_days: 15, is_active: true, opening_balance: 4200, opening_balance_date: d(-130) },
  ],
  cropResiduals: [],
  // Today's day card: a contract job split over two plots, an advance, a
  // recovery and a salary payment — every money row the card draws.
  labourLogs: [
    { id: 'll1', labourName: 'Ramesh gang', labourMasterId: null, plotId: 'p1', plotLabel: 'Plot E1', date: TODAY_STR,
      workers: 6, ratePerDay: 40, totalCost: 2600, purpose: 'spraying', contractType: 'tank_wise', contractQty: 163, isPaid: false },
    { id: 'll2', labourName: 'Ramesh gang', labourMasterId: null, plotId: 'p2', plotLabel: 'Plot F', date: TODAY_STR,
      workers: 6, ratePerDay: 40, totalCost: 3920, purpose: 'spraying', contractType: 'tank_wise', contractQty: 163, isPaid: false },
  ],
  advances: [
    { id: 'ad1', labourerId: 'w1', date: TODAY_STR, amount: 2000, reason: 'Medical', paymentMode: 'upi' },
    { id: 'ad2', labourerId: 'w2', date: d(-1), amount: -1500, reason: '', paymentMode: 'cash' },
  ],
  salaryPayments: [{ id: 'sp1', labourerId: 'w2', date: TODAY_STR, amount: 9210, month: d(-30).slice(0, 7), paymentMode: 'bank' }],
  livestockMaster: LIVESTOCK, livestockCountLogs: LIVESTOCK_COUNTS,
  livestockHealthLogs: LIVESTOCK_HEALTH,
  livestockRevenue: [{ id: 'lr1', livestockId: LIVESTOCK[0].id, revenueDate: d(-3), revenueType: 'milk', quantity: 40, unit: 'litres', amount: 2400, paymentMode: 'cash' }],
  farmExpenses: [
    { id: 'fe1', expenseDate: d(-4), category: 'feed', amount: 3200, description: 'Cattle feed — 2 bags', attributedTo: 'livestock', livestockId: null },
    { id: 'fe3', expenseDate: d(-20), category: 'veterinary', amount: 600, description: 'FMD + HS vaccine', attributedTo: 'livestock', livestockId: 'l1' },
    { id: 'fe2', expenseDate: d(-9), category: 'plants', amount: 4500, description: '30 mango saplings', attributedTo: 'general', livestockId: null, paidTo: 'Nursery' },
    { id: 'fe4', expenseDate: TODAY_STR, category: 'utilities', amount: 1850, description: 'electricity bill', attributedTo: 'general', livestockId: null, paidTo: 'UPPCL', paymentMode: 'upi' },
  ],
}

const AUTH = {
  loading: false,
  user:    { id: 'u1', email: 'owner@example.com' },
  profile: { id: 'u1', full_name: 'Vipul Nanda', email: 'owner@example.com', phone: '9876543210', avatar_url: null },
  // Team & Roles reads these through the store; stubbed so the panel draws people.
  loadMembers: async () => [
    { user_id: 'u1', role: 'admin',     user_profiles: { full_name: 'Vipul Nanda',  email: 'owner@example.com' } },
    { user_id: 'u2', role: 'manager',   user_profiles: { full_name: 'Ramesh Kumar', email: 'ramesh@example.com' } },
    { user_id: 'u3', role: 'manager',   user_profiles: { full_name: 'Sunil Yadav',  email: 'sunil@example.com' } },
    { user_id: 'u4', role: 'view_only', user_profiles: { full_name: 'Puneet Nanda', email: 'puneet@example.com' } },
  ],
  loadInvitations: async () => [
    { id: 'i1', role: 'manager', email: 'new.manager@example.com', token: 'tok', expires_at: new Date(Date.now() + 5 * 864e5).toISOString() },
  ],
  loadUsers: async () => {},
  users: [
    { id: 'u1', full_name: 'Vipul Nanda', email: 'owner@example.com', is_active: true },
    { id: 'u9', full_name: 'Old Munshi',  email: 'munshi@example.com', is_active: false },
  ],
  farms:   [{ farm_id: 'f1', role: 'admin', farm_name: 'Pallia Farm', name: 'Pallia Farm', total_acres: 68 },
            { farm_id: 'f2', role: 'admin', farm_name: 'River Farm',  name: 'River Farm',  total_acres: 22 }],
  activeFarmId: 'f1',
  activeFarm:   { farm_id: 'f1', role: 'admin', name: 'Pallia Farm', farm_name: 'Pallia Farm', farm_location: 'Pilibhit, UP', total_acres: 68 },
}

// The Ledger's P&L tab is pure props, so it draws here with no session at all —
// figures are the owner's real ones (3 Sep), which is what makes the layout
// worth looking at: ₹25L revenue strings are the widest this screen ever shows.
const PnlDemo = () => (
  <div className="h-full overflow-y-auto px-4 pb-8">
    <PnlTab
      totalIncome={0} totalExpenses={1627352} openingCost={1353366}
      cropPnl={[
        { plot_name: 'Plot O',  crop_name: 'Paddy',     season: 'kharif_2026', total_cost: 18539,  revenue: 0, expected_revenue: 50200,  margin_pct: 0, expected_margin_pct: 63.1 },
        { plot_name: 'Plot E1', crop_name: 'Sugarcane', season: 'kharif_2025', total_cost: 159109, revenue: 0, expected_revenue: 2516150, margin_pct: 0, expected_margin_pct: 79.9 },
        { plot_name: 'Plot H',  crop_name: 'Paddy',     season: 'kharif_2026', total_cost: 525868, revenue: 1332950, expected_revenue: 1332950, margin_pct: 60.5, expected_margin_pct: 59.2 },
      ]}
      livestockPnl={[
        { animal_name: 'Ganga', species: 'cow', total_cost: 0, total_revenue: 0, profit_loss: 0 },
        { animal_name: 'Broiler — Batch 1', species: 'poultry', total_cost: 5116, total_revenue: 0, profit_loss: -5116 },
      ]} />
  </div>
)

// Money Out, with the shapes that actually caused trouble: a vendor bill whose
// description arrives as "Purchase from …", and a group settled elsewhere.
const MoneyOutDemo = () => (
  <div className="h-full overflow-y-auto px-4 pb-8">
    <ExpensesTab
      openingCost={1353366}
      canPay
      onGoVendors={() => {}} onGoSalary={() => {}} onPayRow={() => {}}
      vendorPayments={[]}
      purchases={[
        { id: 'p1', billNo: '4703', invoiceNo: '4703', billDate: '2026-08-08', itemId: 'i1', qty: 2, rate: 900, amount: 1800 },
        { id: 'p2', billNo: '4703', invoiceNo: '4703', billDate: '2026-08-08', itemId: 'i2', qty: 1, rate: 700, amount: 700 },
      ]}
      inventoryMaster={[{ id: 'i1', name: 'Urea', unit: 'bag' }, { id: 'i2', name: 'DAP', unit: 'bag' }]}
      labourLogs={[]}
      salaryRows={[{ month: '2026-08', label: 'Aug 2026', workers: 9, earned: 78400, paid: 75750, pending: 2650 }]}
      expenseLedger={[
        { id: 'p1', entry_date: '2026-08-08', description: 'Purchase from New Ankur', amount: 1800, expense_type: 'vendor_purchase', is_paid: false },
        { id: 'p2', entry_date: '2026-08-08', description: 'Purchase from New Ankur', amount: 700,  expense_type: 'vendor_purchase', is_paid: false },
        { id: 'e1', entry_date: '2026-08-20', description: 'Diesel for tractor',      amount: 2400, expense_type: 'farm_expense', category: 'farm_expense', is_paid: true, paid_date: '2026-08-20', payment_mode: 'cash' },
        { id: 'e2', entry_date: '2026-08-24', description: 'Medicine',                amount: 900,  expense_type: 'farm_expense', category: 'farm_expense', is_paid: false },
      ]} />
  </div>
)

// Step 2 of Add Plot. Props only, so it draws here with no session and no
// plots table — which is the whole reason it takes a draft rather than reading
// the store. Two neighbours are seeded: the dimmed context polygons are what
// make a boundary tappable in the right place, and they only show up here.
const NEIGHBOURS = [
  { name: 'Plot E1', points: [
    { lat: 28.5090, lng: 80.4840 }, { lat: 28.5090, lng: 80.4880 },
    { lat: 28.5065, lng: 80.4880 }, { lat: 28.5065, lng: 80.4840 }] },
  { name: 'Plot F', points: [
    { lat: 28.5060, lng: 80.4840 }, { lat: 28.5060, lng: 80.4885 },
    { lat: 28.5035, lng: 80.4885 }, { lat: 28.5035, lng: 80.4840 }] },
]

function PlotDrawDemo() {
  const [draft, setDraft] = useState({ name: 'Back field', area_acres: '', soil_type: 'loamy' })
  const [open,  setOpen]  = useState(true)

  if (!open) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-sm" style={{ color: 'var(--c-muted)' }}>
          Back closed the drawing step — in Admin this returns to the details form.
        </p>
        <button onClick={() => setOpen(true)} className="px-4 py-2 rounded-xl text-xs font-bold"
          style={{ background: '#8A9A5B', color: '#fff' }}>Reopen</button>
        <button onClick={() => setDraft({ name: 'Back field', area_acres: '4', soil_type: 'loamy' })}
          className="px-4 py-2 rounded-xl text-xs font-bold border"
          style={{ borderColor: '#BA751766', color: '#BA7517' }}>
          Reset with 4 acres typed (to see the mismatch line)
        </button>
      </div>
    )
  }

  return (
    <PlotDrawScreen
      draft={draft}
      onPatch={fields => setDraft(d => ({ ...d, ...fields }))}
      farmName="Pallia Farm"
      existing={NEIGHBOURS}
      center={[80.4863, 28.5073]}
      onBack={() => setOpen(false)}
      onSave={() => setOpen(false)}
    />
  )
}

// The real top bar — the profile drawer and the theme switch — so the drawer's
// root, its panels and the farm switcher can be checked without a session.
// (Team & access and Farm call Supabase for members/capex; here those calls
// fail quietly and the sections render empty, which is fine for a layout check.)
function DrawerDemo() {
  return (
    <div className="relative h-full flex flex-col">
      <TopBar />
      <div className="flex-1 flex items-center justify-center text-sm" style={{ color: 'var(--c-faint)' }}>
        Tap the avatar to open the drawer
      </div>
    </div>
  )
}

// The app shell as App draws it — the real TopBar over the real Field map — so
// the drawer can be checked against the map's own chrome (the 16th round's
// "fields overlapping with left panel" lived exactly there).
function ShellDemo() {
  return (
    <div className="relative h-full flex flex-col">
      <TopBar />
      <main className="relative flex-1 overflow-hidden min-h-0"><Field /></main>
    </div>
  )
}

const SCREENS = {
  shell:     { label: 'Shell',     Component: ShellDemo },
  drawer:    { label: 'Drawer',    Component: DrawerDemo },
  field:     { label: 'Field',     Component: Field },
  today:     { label: 'Today',     Component: Today },
  harvest:   { label: 'Harvest',   Component: Harvest },
  resources: { label: 'Resources', Component: ResourcesPage },
  media:     { label: 'Media',     Component: Media },
  ledger:    { label: 'Ledger',    Component: LedgerPage },
  admin:     { label: 'Masters',   Component: Admin },
  labour:    { label: 'People',  Component: Labour },
  livestock: { label: 'Livestock', Component: Livestock },
  trees:     { label: 'Trees',     Component: Trees },
  pnl:       { label: 'P&L',       Component: PnlDemo },
  moneyout:  { label: 'Money Out', Component: MoneyOutDemo },
  plotdraw:  { label: 'Draw Plot', Component: PlotDrawDemo },
}

export default function UiKit() {
  const [params, setParams] = useSearchParams()
  const screen = params.get('screen') || ''
  const [seeded, setSeeded] = useState(false)

  // The app's own loadAll() runs for the seeded farm, fails (there is no
  // session), and empties every slice — so the fixture has to win any race:
  // re-apply it whenever something clears it.
  useEffect(() => {
    const apply = () => useAppStore.setState(FIXTURE)
    useAuthStore.setState(AUTH)
    useTreeStore.setState(TREES)
    // A machine page's Fuel & work reads Supabase directly — serve the fixture.
    machineFuelSource.load = async (id) => MACHINE_FUEL[id] || { issues: [], diesel: [] }
    // A Playwright script stubs store actions through this (dev-only page).
    window.__uikitStore = useAppStore
    apply()
    setSeeded(true)
    return useAppStore.subscribe(s => { if (s.cropCycles !== CYCLES) apply() })
  }, [])

  const Chosen = SCREENS[screen]?.Component

  // Pull-to-refresh, wired exactly as App does but counting instead of
  // reloading, so a harness can drive a touch drag and read the result.
  const [ptrEl, setPtrEl] = useState(null)
  const [ptrCount, setPtrCount] = useState(0)
  const onPtr = React.useCallback(() => setPtrCount(c => c + 1), [])
  const ptr = usePullToRefresh(ptrEl, onPtr)

  return (
    <div className="h-screen flex flex-col" style={{ background: 'var(--c-bg)', color: 'var(--c-text)' }}>
      <div className="shrink-0 flex gap-1.5 px-3 py-2 overflow-x-auto no-scrollbar border-b"
        style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border)' }}>
        {[['', 'Components'], ...Object.entries(SCREENS).map(([k, v]) => [k, v.label])].map(([k, label]) => (
          <button key={k || 'kit'} onClick={() => setParams(k ? { screen: k } : {})}
            className="shrink-0 px-3 h-8 rounded-lg text-[13px] font-bold"
            style={screen === k
              ? { background: '#8A9A5B', color: '#fff' }
              : { background: 'var(--c-ghost)', color: 'var(--c-muted)' }}>
            {label}
          </button>
        ))}
      </div>

      <div ref={setPtrEl} className="relative flex-1 min-h-0 overflow-hidden">
        <PullIndicator distance={ptr.distance} refreshing={ptr.refreshing} />
        <span data-testid="ptr-count" className="hidden">{ptrCount}</span>
        {!seeded ? null : Chosen ? <Chosen /> : <Gallery />}
      </div>
    </div>
  )
}

// ── The component gallery ────────────────────────────────────────────────────
const TASKS = [
  { id: 't1', plotLabel: 'Plot F', cropName: 'Sugarcane', label: 'First weeding', type: 'weeding', day: 45, dateStr: d(-3), daysOverdue: 3 },
  { id: 't2', plotLabel: 'Plot G', cropName: 'Paddy',     label: 'Irrigation',    type: 'irrigation', day: 20, dateStr: d(0), daysUntil: 0 },
  { id: 't3', plotLabel: 'Plot H', cropName: 'Wheat',     label: 'Fertilizer',    type: 'fertilizer', day: 30, dateStr: d(4), daysUntil: 4 },
]
const HISTORY = new Set([d(-1), d(-2), d(-3), d(-6), d(-9), d(-12)])
const GROUPS = (v) => [
  { key: 'plot',     label: 'Plot',     options: [['all', 'All plots'], ['p1', 'Plot E1'], ['p2', 'Plot F'], ['p3', 'Back field']] },
  { key: 'activity', label: 'Activity', options: [['all', 'All activity'], ['weeding', 'Weeding'], ['sowing', 'Sowing'], ['events', 'Events']] },
  { key: 'year',     label: 'Year',     options: [['all', 'All years'], ['2026', '2026'], ['2025', '2025']] },
  { key: 'month',    label: 'Month',    options: v.year === '2025' ? [['all', 'All months'], ['12', 'Dec']] : [['all', 'All months'], ['07', 'Jul'], ['08', 'Aug']] },
  { key: 'sort',     label: 'Sort', allValue: 'newest', options: [['newest', 'Newest first'], ['oldest', 'Oldest first']] },
]
const btn = { background: '#8A9A5B18', borderColor: '#8A9A5B40', color: '#8A9A5B' }

function Gallery() {
  const [filters, setFilters] = useState({ plot: 'p2', activity: 'weeding', year: 'all', month: 'all', sort: 'newest' })
  const [cat, setCat] = useState('all')
  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-[420px] mx-auto pb-10">

        <Label>Today — header</Label>
        <div className="px-4 pt-4 pb-2 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-xl font-bold truncate">Good morning, Vipul</h1>
            <p className="text-sm text-[var(--c-muted)] min-h-[20px] truncate">☀️ 34° · Clear Sky</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button className="flex items-center gap-1.5 h-10 px-3 rounded-xl border text-xs font-semibold"
              style={{ background: '#8A9A5B12', borderColor: '#8A9A5B80', color: '#8A9A5B' }}>
              <Filter size={13} style={{ color: '#8A9A5B' }} /> History
            </button>
            <button className="relative w-10 h-10 flex items-center justify-center rounded-xl border"
              style={{ background: 'var(--c-card)', borderColor: 'var(--c-border-md)' }}>
              <Bell size={17} className="text-[var(--c-sub)]" />
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full text-[12px] font-bold"
                style={{ background: '#E24B4A', color: '#fff' }}>4</span>
            </button>
          </div>
        </div>

        <Label>Bell popover — task calendar with history</Label>
        <div className="px-4">
          <div className="rounded-2xl border p-3.5 shadow-2xl" style={{ background: 'var(--c-nav)', borderColor: 'var(--c-border-md)' }}>
            <p className="text-[12px] font-bold uppercase tracking-wide text-[var(--c-faint)] mb-3">Task Calendar</p>
            <TaskCalendar tasks={TASKS} todayStr={TODAY_STR} historyDates={HISTORY}
              onOpenDay={() => {}} onMarkDone={() => {}} />
          </div>
        </div>

        <Label>Combined filter (tap it) + applied chips</Label>
        <div className="px-4 flex items-center gap-2">
          <FilterSheet value={filters} onChange={setFilters} groups={GROUPS} applyLabel={() => 'Show 34 items'} />
          <span className="text-[13px] text-[var(--c-faint)]">← tap</span>
        </div>
        <AppliedChips value={filters} groups={GROUPS} onChange={setFilters} className="px-4 pt-2" />

        <Label>Register card + add + filter</Label>
        <div className="px-4 space-y-2">
          <AddButton onClick={() => {}}>New Purchase</AddButton>
          <FilterSelect value={cat} onChange={setCat}
            options={[['all', 'All categories'], ['seed', '🌾 Seeds'], ['fuel', '⛽ Fuel']]} />
          <RegisterCard title="Urea" subline="Fertilizers · WAC ₹266/bag" figure={12} figureLabel="bag"
            status={{ text: '⚠ Low (min 20)', color: '#BA7517' }} borderColor="#BA751759"
            action={{ label: '→ Issue to Plot', onClick: () => {} }} />
          <div className="flex gap-2 pt-1">
            <button className="flex-1 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5" style={btn}>
              <Plus size={13} strokeWidth={2.5} /> Log Activity
            </button>
            <button className="flex-1 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5" style={btn}>
              <Receipt size={13} strokeWidth={2.5} /> Log Expense
            </button>
          </div>
        </div>

        <Label>Count chips</Label>
        <div className="px-4 flex flex-wrap gap-2">
          <Pill count={2} label="Overdue" color="#E24B4A" />
          <Pill count={1} label="Scheduled" color="#8A9A5B" />
          <Pill count={3} label="Logged" color="#3b82f6" />
          <Pill count={7} label="Named Workers" color="#6366f1" icon={<Users size={11} />} />
          <Pill count={3} label="Outside Labour" color="#f59e0b" icon={<HardHat size={11} />} />
        </div>
      </div>
    </div>
  )
}

const Label = ({ children }) => (
  <p className="px-4 pt-6 pb-1 text-[12px] font-bold uppercase tracking-widest" style={{ color: '#8A9A5B' }}>{children}</p>
)
function Pill({ count, label, color, dim, icon }) {
  return (
    <div className={`shrink-0 flex items-center gap-1.5 h-7 px-2.5 rounded-full border ${dim ? 'opacity-40' : ''}`}
      style={{ background: color + '12', borderColor: color + '55' }}>
      {icon && <span style={{ color }}>{icon}</span>}
      <span className="text-[13px] font-bold tabular-nums" style={{ color }}>{count}</span>
      <span className="text-[13px] font-semibold" style={{ color }}>{label}</span>
    </div>
  )
}
