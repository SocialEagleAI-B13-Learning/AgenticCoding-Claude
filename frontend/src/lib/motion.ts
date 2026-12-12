/** Chakra props that collide with framer-motion props are removed. */
export type MotionSafeProps<T> = Omit<
  T,
  'transition' | 'onAnimationStart' | 'onDrag' | 'onDragStart' | 'onDragEnd'
>
