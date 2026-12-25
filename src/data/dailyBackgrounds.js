// One background photo per day. The list repeats every 21 days.
// To use your own photos, drop them in assets/daily and replace the entries below.
export const DAILY_BACKGROUNDS = [
  require("../../assets/daily/day-01.jpg"),
  require("../../assets/daily/day-02.jpg"),
  require("../../assets/daily/day-03.jpg"),
  require("../../assets/daily/day-04.jpg"),
  require("../../assets/daily/day-05.jpg"),
  require("../../assets/daily/day-06.jpg"),
  require("../../assets/daily/day-07.jpg"),
  require("../../assets/daily/day-08.jpg"),
  require("../../assets/daily/day-09.jpg"),
  require("../../assets/daily/day-10.jpg"),
  require("../../assets/daily/day-11.jpg"),
  require("../../assets/daily/day-12.jpg"),
  require("../../assets/daily/day-13.jpg"),
  require("../../assets/daily/day-14.jpg"),
  require("../../assets/daily/day-15.jpg"),
  require("../../assets/daily/day-16.jpg"),
  require("../../assets/daily/day-17.jpg"),
  require("../../assets/daily/day-18.jpg"),
  require("../../assets/daily/day-19.jpg"),
  require("../../assets/daily/day-20.jpg"),
  require("../../assets/daily/day-21.jpg"),
];

// Whole days since 1970 in the phone's local time, so everything changes at local midnight.
export function getLocalDayNumber(date = new Date()) {
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
}

export function getDailyBackground(date = new Date()) {
  return DAILY_BACKGROUNDS[getLocalDayNumber(date) % DAILY_BACKGROUNDS.length];
}
