# core/time

the app's clock, the ONLY place that reads the device clock (lint forbids Date.now() and new Date() elsewhere): now()
(the world's time from checkTime, kept with the stopwatch, performance.now(); the device clock with the saved difference
until then), stamp() (a moment; while the world's time isn't known, marked Unsure), checkTime (TIME_SOURCES asked at
once, CHECK_WAIT_MS at most, pickAnswer: the fastest that agree), watchClock (the device clock against the stopwatch: a
jump), startClock (when to check), clockOff, the difference saved for the next page (saveClock: only while an identity
is saved), the last world time known (saveLastWorld / loadLastWorld), config.ts
