/** Es läuft bereits ein Training (ohne endedAt); ein zweites für heute wird nicht angelegt. */
export class RunningWorkoutError extends Error {
  readonly workoutId: number
  constructor(workoutId: number) {
    super(`Training ${workoutId} läuft noch.`)
    this.name = 'RunningWorkoutError'
    this.workoutId = workoutId
  }
}

/** Das Datum liegt nach heute; Trainings werden nur für heute oder früher angelegt. */
export class FutureDateError extends Error {
  constructor() {
    super('Datum liegt in der Zukunft.')
    this.name = 'FutureDateError'
  }
}
