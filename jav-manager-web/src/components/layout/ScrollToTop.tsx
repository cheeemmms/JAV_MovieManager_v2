import { useEffect } from "react"
import { useLocation, useNavigationType } from "react-router-dom"

/**
 * 路由前进（PUSH/REPLACE）时窗口回顶；POP（后退/前进按钮）不动，
 * 由各页面自己的滚动恢复逻辑接管。
 */
export function ScrollToTop() {
  const { pathname } = useLocation()
  const navigationType = useNavigationType()

  useEffect(() => {
    if (navigationType !== "POP") {
      window.scrollTo(0, 0)
    }
  }, [pathname, navigationType])

  return null
}
