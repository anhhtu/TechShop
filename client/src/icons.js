import {
  Clock, CircleCheck, Truck, PackageCheck, Ban,
  Laptop, Smartphone, Tablet, Headphones, Watch, Speaker, Monitor, Mouse, Package,
} from '@lucide/vue';

export {
  Zap, ShoppingCart, User, LogOut, LogIn, ClipboardList, ChevronDown, ChevronLeft, ChevronRight,
  LayoutDashboard, LayoutGrid, ShieldCheck, RotateCcw, Headset, Phone, Mail, MapPin, Tags, Users, Store,
  Menu, X, Search, SlidersHorizontal, Check, Plus, Minus, Trash2, ArrowRight, ArrowLeft, CircleAlert,
  BadgePercent, Banknote, QrCode, LoaderCircle, Lock, Eye, EyeOff, Bot, Send, Sparkles, MessageCircle, RefreshCw,
  Pencil, Printer, Upload, Copy, Receipt, KeyRound
} from '@lucide/vue';
export { Clock, CircleCheck, Truck, PackageCheck, Ban, Laptop, Smartphone, Tablet, Headphones, Watch, Speaker, Monitor, Mouse, Package };

export const STATUS_ICON = {
  PENDING: Clock, CONFIRMED: CircleCheck, SHIPPING: Truck, DELIVERED: PackageCheck, CANCELLED: Ban,
};
export const CATEGORY_ICON = {
  laptop: Laptop, 'dien-thoai': Smartphone, 'may-tinh-bang': Tablet, 'tai-nghe': Headphones,
  'dong-ho-thong-minh': Watch, loa: Speaker, 'man-hinh': Monitor, 'phu-kien': Mouse,
};
export const iconFor = (slug) => CATEGORY_ICON[slug] || Package;