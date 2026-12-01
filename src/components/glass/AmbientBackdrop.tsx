export function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    >
      <div
        className="ambient-orb-a absolute -left-24 -top-24 h-[34rem] w-[34rem] rounded-full opacity-55 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(148, 163, 184, 0.32) 0%, rgba(148, 163, 184, 0) 70%)',
        }}
      />
      <div
        className="ambient-orb-b absolute -bottom-32 -right-24 h-[36rem] w-[36rem] rounded-full opacity-50 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(100, 116, 139, 0.34) 0%, rgba(100, 116, 139, 0) 70%)',
        }}
      />
      <div
        className="ambient-orb-a absolute left-1/2 top-1/3 h-[26rem] w-[26rem] -translate-x-1/2 rounded-full opacity-30 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(226, 232, 240, 0.24) 0%, rgba(226, 232, 240, 0) 72%)',
        }}
      />
    </div>
  );
}
