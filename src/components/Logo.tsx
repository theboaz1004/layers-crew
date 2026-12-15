import logo from '../assets/logo.png';

/** 매장 로고 (어두운 화면에서는 흰색으로) */
export function Logo({ className = 'h-10' }: { className?: string }) {
  return <img src={logo} alt="CAFE layers." className={`logo-img w-auto select-none ${className}`} draggable={false} />;
}
