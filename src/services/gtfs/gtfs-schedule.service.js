import prisma from "../../lib/prisma.js";
import {
  getChennaiServiceDateInfo,
  isServiceActiveOnDate,
} from "../../utils/gtfs-time.utils.js";

/**
 * Resolves all active GTFS service_id values for a given date in Asia/Kolkata.
 */
export async function getActiveTransitServices(feedImportId, dateInput) {
  const { ymd, weekday } = getChennaiServiceDateInfo(dateInput);

  const [calendars, exceptions] = await Promise.all([
    prisma.transitServiceCalendar.findMany({
      where: { feedImportId },
    }),
    prisma.transitCalendarException.findMany({
      where: { feedImportId, date: ymd },
    }),
  ]);

  const calendarMap = new Map(calendars.map((c) => [c.serviceId, c]));
  const exceptionsByService = new Map();

  for (const ex of exceptions) {
    if (!exceptionsByService.has(ex.serviceId)) {
      exceptionsByService.set(ex.serviceId, []);
    }
    exceptionsByService.get(ex.serviceId).push(ex);
  }

  const allServiceIds = new Set([
    ...calendarMap.keys(),
    ...exceptionsByService.keys(),
  ]);

  const activeServiceIds = [];
  for (const sid of allServiceIds) {
    if (
      isServiceActiveOnDate(
        calendarMap.get(sid) || null,
        exceptionsByService.get(sid) || [],
        ymd,
        weekday
      )
    ) {
      activeServiceIds.push(sid);
    }
  }

  return { ymd, weekday, activeServiceIds };
}

/**
 * Retrieves scheduled stop_times and any frequency-based services for a stop
 * on a given service date (in Asia/Kolkata).
 */
export async function getTransitSchedule({
  stopDbId,
  date,
  directionId,
  limit = 50,
} = {}) {
  const stop = await prisma.transitStop.findUnique({
    where: { id: stopDbId },
    select: {
      id: true,
      feedImportId: true,
      stopId: true,
      stopName: true,
    },
  });

  if (!stop) return null;

  const { ymd, weekday, activeServiceIds } = await getActiveTransitServices(
    stop.feedImportId,
    date
  );

  if (activeServiceIds.length === 0) {
    return {
      stop: { id: stop.id, stopId: stop.stopId, stopName: stop.stopName },
      serviceDate: ymd,
      weekday,
      departures: [],
      frequencies: [],
    };
  }

  const stopTimes = await prisma.transitStopTime.findMany({
    where: {
      stopDbId: stop.id,
      trip: {
        serviceId: { in: activeServiceIds },
        ...(directionId !== undefined && directionId !== null
          ? { directionId }
          : {}),
      },
    },
    orderBy: { departureSeconds: "asc" },
    take: limit,
    select: {
      arrivalTime: true,
      departureTime: true,
      arrivalSeconds: true,
      departureSeconds: true,
      stopSequence: true,
      trip: {
        select: {
          id: true,
          tripId: true,
          tripHeadsign: true,
          directionId: true,
          serviceId: true,
          route: {
            select: {
              id: true,
              routeId: true,
              routeShortName: true,
              routeLongName: true,
              routeType: true,
              agency: { select: { agencyName: true } },
            },
          },
          frequencies: {
            select: {
              startTime: true,
              endTime: true,
              headwaySecs: true,
              exactTimes: true,
            },
          },
        },
      },
    },
  });

  const frequencies = [];
  const departures = stopTimes.map((st) => {
    if (st.trip.frequencies?.length > 0) {
      for (const f of st.trip.frequencies) {
        frequencies.push({
          tripId: st.trip.tripId,
          routeShortName: st.trip.route.routeShortName,
          routeLongName: st.trip.route.routeLongName,
          startTime: f.startTime,
          endTime: f.endTime,
          headwaySecs: f.headwaySecs,
          exactTimes: f.exactTimes,
        });
      }
    }

    return {
      tripId: st.trip.tripId,
      tripHeadsign: st.trip.tripHeadsign,
      directionId: st.trip.directionId,
      serviceId: st.trip.serviceId,
      stopSequence: st.stopSequence,
      arrivalTime: st.arrivalTime,
      departureTime: st.departureTime,
      isAfterMidnight: st.departureSeconds >= 86400,
      route: {
        id: st.trip.route.id,
        routeId: st.trip.route.routeId,
        routeShortName: st.trip.route.routeShortName,
        routeLongName: st.trip.route.routeLongName,
        routeType: st.trip.route.routeType,
        agencyName: st.trip.route.agency?.agencyName || null,
      },
    };
  });

  return {
    stop: { id: stop.id, stopId: stop.stopId, stopName: stop.stopName },
    serviceDate: ymd,
    weekday,
    departures,
    frequencies,
  };
}
