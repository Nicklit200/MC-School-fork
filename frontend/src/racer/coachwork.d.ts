type GeometryAttribute = {
  array: Float32Array
  count: number
}

export type CarPart = {
  name: string
  parent: CarPart | null
  rotation: { x: number }
}

type ModelPart = CarPart & (
  | { isMesh?: false }
  | {
      isMesh: true
      geometry: {
        index: { count: number } | null
        getAttribute(name: 'position' | 'normal'): GeometryAttribute
      }
    }
)

type CarModel = CarPart & {
  traverse(callback: (part: ModelPart) => void): void
  userData: { animate(distance: number, turn: number, braking: boolean): void }
}

export function sportsCar(
  kind: number,
  paint: string,
  decal: boolean,
  wing: boolean,
  rims: boolean,
  studio?: boolean,
  traffic?: boolean,
): CarModel
