export type PreferGuardOptions = {
  commonRoot?: string;
  /** Consumer guard barrel. Defaults to @gost-kit/common. */
  source?: string;
  /** Absolute guard file; siblings use direct relative imports to avoid cycles. */
  implementation?: string;
  /** Report checks whose replacement could lose TypeScript narrowing, without a fix. */
  reportUnsafe?: boolean;
};
