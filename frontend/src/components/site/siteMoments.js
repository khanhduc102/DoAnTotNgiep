import { useEffect } from 'react'

// Bộ chạy moment của skill taste-skill, chép nguyên trong public/assets/moments. Vite không cho mã nguồn
// import file trong public, nên nạp bằng một thẻ <script type="module"> (cách Vite cho phép), một lần mỗi phiên.
let momentsPromise = null

export function loadMoments() {
  if (!momentsPromise) {
    window.__momentsManual = true
    momentsPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.type = 'module'
      script.textContent =
        "import m from '/assets/moments/moments.js'; window.__dhMoments = m; window.dispatchEvent(new Event('dh-moments'))"
      window.addEventListener('dh-moments', () => resolve(window.__dhMoments), { once: true })
      script.onerror = reject
      document.head.appendChild(script)
    })
  }
  return momentsPromise
}

// Gắn moment vào phần tử ref (có data-moment) sau khi React vẽ xong, gỡ khi rời trang hoặc deps đổi.
// Không tải được bộ chạy: phần tử giữ trạng thái tĩnh (ảnh thường, hàng chữ đứng yên).
export function useMoment(ref, deps = []) {
  useEffect(() => {
    const el = ref.current
    if (!el) return undefined
    let active = true
    loadMoments()
      .then((moments) => active && moments.mount(el))
      .then(() => {
        if (active) document.documentElement.dataset.momentsReady = '1'
      })
      .catch(() => {
        el.classList.add('mo-safe')
      })
    return () => {
      active = false
      try {
        el.__moment?.destroy?.()
      } catch {
        // đã gỡ
      }
      delete el.__moment
      delete el.__momentP
      el.removeAttribute('data-moment-mounted')
      el.querySelectorAll(':scope > canvas').forEach((canvas) => canvas.remove())
    }
    // deps do nơi gọi truyền vào (vd ảnh của trang)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
}
