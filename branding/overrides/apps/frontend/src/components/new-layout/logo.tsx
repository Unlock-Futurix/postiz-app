// Postloom mark (replaces the upstream logo at build time, see branding/apply.mjs)
export const Mark = () => (
  <>
    <rect x="4" y="4" width="52" height="52" rx="14" fill="#612BD3" />
    <rect x="19" y="13" width="7" height="34" rx="3.5" fill="#fff" />
    <rect x="34" y="13" width="7" height="34" rx="3.5" fill="#fff" />
    <rect x="13" y="19" width="34" height="7" rx="3.5" fill="#fff" stroke="#612BD3" strokeWidth="2" />
    <rect x="13" y="34" width="34" height="7" rx="3.5" fill="#fff" stroke="#612BD3" strokeWidth="2" />
    <rect x="19" y="17" width="7" height="11" fill="#fff" stroke="#612BD3" strokeWidth="2" />
    <rect x="34" y="32" width="7" height="11" fill="#fff" stroke="#612BD3" strokeWidth="2" />
  </>
);

export const Logo = () => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="60"
      height="60"
      viewBox="0 0 60 60"
      fill="none"
      className="mt-[8px] min-w-[60px] min-h-[60px]"
      aria-label="Postloom"
    >
      <Mark />
    </svg>
  );
};
