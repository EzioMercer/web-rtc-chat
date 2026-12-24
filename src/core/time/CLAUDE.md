# core/time

the app's clock, the ONLY place that reads the device clock (lint forbids Date.now() and new Date() elsewhere): now()
(the world's time from checkTime, kept with the stopwatch, performance.now(); the device clock with the saved difference
until then), stamp() (a moment; while the world's time isn't known, marked Unsure), checkTime (TIME_SOURCES asked at
once, CHECK_WAIT_MS at most, pickAnswer: the fastest that agree), clockDrift (the device clock minus the stopwatch) and
clockJumped (it changed since then: the clock was changed or the device slept, so how long ago something was isn't
known; TURN credentials are dropped then), watchClock (a jump, noticed for the world's time), startClock (when to
check), clockOff, the difference saved for the next page (saveClock: only while an identity is saved), the last world
time known (saveLastWorld / loadLastWorld), config.ts
