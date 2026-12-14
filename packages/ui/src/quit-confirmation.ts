export interface QuitConfirmationCopy {
  title: string
  message: string
  confirmButtonText: string
  cancelButtonText: string
  type: 'info' | 'warning'
}

/**
 * 退出确认文案按当前任务状态生成：
 * - 空闲：轻量确认，不写“扫描/清理会被中断”这类无关警告；
 * - 扫描中：明确只中断本次扫描；
 * - 清理中：说明已完成项保留、未完成项不会继续，建议等待完成。
 */
export function quitConfirmationCopy(status: { scanning: boolean; cleaning: boolean }): QuitConfirmationCopy {
  if (status.cleaning) {
    return {
      title: '清理尚未完成',
      message: '现在退出会中断当前清理。已经完成的项目会保留清理记录；未完成的项目不会继续执行，建议等待完成后再退出。',
      confirmButtonText: '仍然退出',
      cancelButtonText: '继续清理',
      type: 'warning',
    }
  }
  if (status.scanning) {
    return {
      title: '扫描尚未完成',
      message: '现在退出会中断本次扫描，未完成的扫描结果不会保留；下次打开后可重新扫描。',
      confirmButtonText: '中断并退出',
      cancelButtonText: '继续扫描',
      type: 'warning',
    }
  }
  return {
    title: '要退出 CordClean 吗？',
    message: '退出后会停止本地后台服务；下次打开 CordClean 会重新启动。',
    confirmButtonText: '退出',
    cancelButtonText: '继续使用',
    type: 'info',
  }
}
