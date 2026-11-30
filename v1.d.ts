// Generated from openapi.v1.json by generate.ts. Do not edit: change the
// contract and run `bun run generate` in shared/api.

/**
 * Live UK rail data from Network Rail's and National Rail's open feeds. Every answer is an Ok or an ErrorResponse, told apart by `type` and by the HTTP status. Every key is always present: null means a value does not exist, and states (cancelled, no information yet, withheld) are union members with a `type`. Every tool answers for Great Britain by default, and for Caltrain and BART in the San Francisco Bay Area with network=bay_area (data provided by 511.org). A Bay Area answer has the same shape: its stations' codes stand where a CRS does (CT:PLACE_MLBR), its trains' ids are their uids (CT:101), and its times carry the Bay Area's offset.
 */

/** A public station. */
export type Station = {
	/**
	 * Three-letter CRS code; in the Bay Area, the station's code (CT:PLACE_MLBR).
	 */
	crs: string;
	/** Proper name, e.g. London Paddington. */
	name: string;
};

/** A public station. */
export type PlaceStation = {
	type: "station";
	crs: string;
	name: string;
};

/**
 * A railway location with no public station code: a junction, siding or depot.
 */
export type PlaceLocation = {
	type: "location";
	name: string;
};

/** Somewhere a train is or calls. */
export type Place = PlaceStation | PlaceLocation;

export type Operator = {
	/** ATOC code, e.g. GW; in the Bay Area, the railway's code (CT, BA). */
	code: string;
	/** e.g. Great Western Railway. null when we have no name for the code. */
	name: string | null;
};

/**
 * What kind of service it is, from the timetable. unknown: no schedule matched.
 */
export type ServiceClass = "passenger" | "bus" | "freight" | "ship" | "trip" | "empty_stock" | "unknown";

/** It has happened, at this time. */
export type EstimateActual = {
	type: "actual";
	/** ISO 8601 with the railway's offset, e.g. 2026-10-05T14:26:00+01:00. */
	at: string;
};

/** Expected at this time. */
export type EstimateForecast = {
	type: "forecast";
	/** ISO 8601 with the railway's offset, e.g. 2026-10-05T14:26:00+01:00. */
	at: string;
	/**
	 * darwin: National Rail's forecast. live_report: how late the train was when it was last reported, carried forward. trip_update: the Bay Area railway's GTFS Realtime trip update.
	 */
	source: "darwin" | "live_report" | "trip_update";
};

/** Known to be late, by an amount nobody can say yet. */
export type EstimateDelayedNoEstimate = {
	type: "delayed_no_estimate";
};

/** Nothing live or forecast is known yet. Not the same as on time. */
export type EstimateNoInformation = {
	type: "no_information";
};

/**
 * This will not happen: the train is cancelled, or leaves this call out.
 */
export type EstimateCancelled = {
	type: "cancelled";
};

/** What is known about when something happens. */
export type Estimate = EstimateActual | EstimateForecast | EstimateDelayedNoEstimate | EstimateNoInformation | EstimateCancelled;

/** A timetabled time and what is known about it. */
export type Time = {
	/** The timetabled time. */
	scheduled: string;
	estimate: Estimate;
	/**
	 * Minutes after scheduled (negative is early) when the estimate has a time; null when it has none.
	 */
	delay_minutes: number | null;
};

export type PlatformKnown = {
	type: "known";
	/** A platform is a string: 4A, 10, B. */
	number: string;
	/**
	 * actual: where TRUST reported it. forecast: Darwin's. timetable: planned only, often wrong at large stations. In the Bay Area platforms are the timetable's.
	 */
	source: "actual" | "forecast" | "timetable";
};

/**
 * Darwin asked that the platform not be shown, and hasn't since given one that can be. Some stations withhold theirs hours ahead and take them away again until the train is nearly due: those are withheld all along.
 */
export type PlatformWithheld = {
	type: "withheld";
};

/** No platform information. */
export type PlatformUnknown = {
	type: "unknown";
};

export type Platform = PlatformKnown | PlatformWithheld | PlatformUnknown;

export type Train = {
	/**
	 * TRUST train id, e.g. 671L50MK02. null until TRUST activates the train. In the Bay Area, the run's uid (CT:101).
	 */
	id: string | null;
	/**
	 * Timetable (CIF) uid, e.g. GW001. null where the answer does not identify the schedule. In the Bay Area, the run's uid (CT:101).
	 */
	uid: string | null;
	/**
	 * e.g. 1L50. Headcodes repeat across the country. In the Bay Area, Caltrain's train number (101); empty for BART, whose trains have none.
	 */
	headcode: string;
	operator: Operator | null;
};

export type TrainRef = {
	/** TRUST train id; in the Bay Area, the run's uid. */
	id: string;
	headcode: string;
};

export type ResolutionStation = {
	type: "station";
	crs: string;
	name: string;
};

/** A name for several stations, all of which were searched. */
export type ResolutionGroup = {
	type: "group";
	/** e.g. London Terminals. */
	name: string;
	stations: Station[];
};

export type Resolution = ResolutionStation | ResolutionGroup;

/** A station argument and what it was understood to mean. */
export type StationArgument = {
	/** What was asked for. */
	query: string;
	resolution: Resolution;
};

/**
 * A stop after this station, where passengers can get off. The time is the arrival.
 */
export type CallingPoint = {
	station: Place;
	time: Time;
	platform: Platform;
};

export type FormationDivides = {
	type: "divides";
	at: Place;
};

export type FormationJoins = {
	type: "joins";
	at: Place;
};

/** The train divides, or joins another portion, later on. */
export type FormationChange = FormationDivides | FormationJoins;

/**
 * The inbound train that physically becomes this one. If it is late, this usually is too.
 */
export type FormedFrom = {
	headcode: string;
	origin: Place;
	/** When the inbound is expected here. null when there is no time for it. */
	expected_arrival: string | null;
};

export type Departure = {
	train: Train;
	service_class: ServiceClass;
	origin: Place;
	destination: Place;
	/**
	 * Which way round it goes, when it starts and ends at the station you asked about: one stop, or two where one doesn't tell it from another way round. Empty for any other train.
	 */
	via: Place[];
	departs: Time;
	platform: Platform;
	calling_points: CallingPoint[];
	/** Booked arrival at its destination. null when the timetable has none. */
	destination_arrival: string | null;
	/**
	 * Coaches in the formation here, from Darwin. null when Darwin has not said.
	 */
	coaches: number | null;
	formation_changes: FormationChange[];
	formed_from: FormedFrom | null;
	/** Darwin's reason for lateness. null when it has given none. */
	delay_reason: string | null;
	/** false when Darwin asks that this call not be shown on boards. */
	advertised: boolean;
};

export type DeparturesRequest = {
	station: StationArgument;
	calling_at: StationArgument | null;
	/** HH:MM, the railway's local time. null when not given. */
	from_time: string | null;
	/** HH:MM, the railway's local time. null when not given. */
	to_time: string | null;
	limit: number;
	/** The railway asked about. */
	network: "gb" | "bay_area";
};

/**
 * One train, boarded at from and left at to. from is null only when the journey was asked from a group of stations and the itinerary does not say which one it leaves from.
 */
export type Leg = {
	train: Train;
	service_class: ServiceClass;
	from: Place | null;
	departs: Time;
	departure_platform: Platform;
	to: Place;
	arrives: Time;
	arrival_platform: Platform;
	/** Coaches, where Darwin says. null otherwise. */
	coaches: number | null;
};

/** The change between two legs. */
export type Connection = {
	at: Place;
	/** Timetabled minutes between arriving and leaving. */
	minutes: number;
	/**
	 * at_risk: live running leaves less than the minimum interchange. unknown: one side is late with no estimate.
	 */
	outlook: "safe" | "at_risk" | "unknown";
};

export type JourneyDirect = {
	type: "direct";
	departs: Time;
	arrives: Time;
	duration_minutes: number;
	leg: Leg;
};

export type JourneyWithChanges = {
	type: "with_changes";
	departs: Time;
	arrives: Time;
	duration_minutes: number;
	legs: Leg[];
	/** connections[i] is the change from legs[i] to legs[i + 1]. */
	connections: Connection[];
};

export type Journey = JourneyDirect | JourneyWithChanges;

export type JourneyRequest = {
	from: StationArgument;
	to: StationArgument;
	via: StationArgument | null;
	limit: number;
	max_changes: number;
	min_interchange_min: number;
	/** HH:MM, the railway's local time. null when not given. */
	from_time: string | null;
	/** HH:MM, the railway's local time. null when not given. */
	to_time: string | null;
	/** The railway asked about. */
	network: "gb" | "bay_area";
};

/**
 * The last report of a train: TRUST's or Darwin's, or a Bay Area trip update's. location is null when it is not in our location data.
 */
export type Report = {
	location: Place | null;
	/** ISO 8601 with the railway's offset, e.g. 2026-10-05T14:26:00+01:00. */
	at: string;
	/** A pass is reported as a departure. */
	event: "arrival" | "departure";
	/** Negative is early. null off its route, where TRUST gives none. */
	delay_minutes: number | null;
	/** Reported somewhere its schedule does not go. */
	off_route: boolean;
	platform: Platform;
};

/** In the timetable, and nobody has reported it yet. */
export type ProgressNotStarted = {
	type: "not_started";
	/** TRUST has activated it: it is expected to run. */
	activated: boolean;
	/** Booked departure from its origin. */
	departs: string;
	/** Booked arrival at its destination. */
	arrives: string | null;
};

/** On its way, by all that anyone has said. */
export type ProgressRunning = {
	type: "running";
	last_report: Report;
};

/**
 * It will make none of the calls it had left. A train cancelled from somewhere on is not this until then: it runs, and its destination is where it now ends.
 */
export type ProgressCancelled = {
	type: "cancelled";
	/** When the railway said so. null when only the timetable has. */
	since: string | null;
	/** Why, in plain English. null when the railway has not said. */
	reason: string | null;
	/**
	 * The timetable cancelled it beforehand, rather than something going wrong on the day.
	 */
	planned: boolean;
	/**
	 * Booked departure from its origin. null when no schedule matched the run.
	 */
	departs: string | null;
	/** Booked arrival at its destination. */
	arrives: string | null;
	/** null when it was never reported. */
	last_report: Report | null;
};

/** It has got to where it ends, or TRUST says it's over. */
export type ProgressFinished = {
	type: "finished";
	last_report: Report;
};

/**
 * Nobody can say whether it's still running: it should have been reported again by now and hasn't been. Off its route that's after 15 minutes, and on it 30 minutes after it was due in where it ends (60 minutes after its last report, where no schedule matched the run).
 */
export type ProgressUnknown = {
	type: "unknown";
	last_report: Report;
};

export type Progress = ProgressNotStarted | ProgressRunning | ProgressFinished | ProgressCancelled | ProgressUnknown;

/**
 * One run of a train. origin and destination are where it starts and ends today, and null when no schedule matched the run.
 */
export type TrainRun = {
	train: Train;
	/** YYYY-MM-DD */
	run_date: string;
	origin: Place | null;
	destination: Place | null;
	progress: Progress;
};

export type TrainRequest = {
	headcode: string | null;
	train_id: string | null;
	operator: string | null;
	origin: string | null;
	destination: string | null;
	date: string | null;
	/** The railway asked about. */
	network: "gb" | "bay_area";
};

export type LastSeen = {
	location: Place | null;
	/** ISO 8601 with the railway's offset, e.g. 2026-10-05T14:26:00+01:00. */
	at: string;
};

export type DelayedTrain = {
	train: Train;
	service_class: ServiceClass;
	origin: Place | null;
	destination: Place | null;
	delay_minutes: number;
	off_route: boolean;
	last_seen: LastSeen;
};

export type DelaysRequest = {
	min_minutes: number;
	limit: number;
	passenger_only: boolean;
	/** The railway asked about. */
	network: "gb" | "bay_area";
};

export type CancellationReason = {
	/**
	 * TRUST's Delay Attribution code, e.g. TG, or Darwin's number, e.g. 525, for a train that TRUST hasn't cancelled.
	 */
	code: string;
	description: string;
	/** Unknown for Darwin's numbers, and for a code we don't know. */
	category: string;
	/**
	 * A planned reduction (engineering work and the like) rather than something going wrong.
	 */
	planned: boolean;
};

/** It makes none of its calls (TRUST: AT ORIGIN). */
export type CancelledBeforeDeparture = {
	type: "before_departure";
	at: Place;
};

/** It ends here, short of its destination (TRUST: EN ROUTE). */
export type CancelledPartWay = {
	type: "part_way";
	at: Place;
};

/**
 * A schedule that only runs when called upon, and was not needed (TRUST: ON CALL).
 */
export type CancelledNotNeeded = {
	type: "not_needed";
	at: Place;
};

/**
 * Cancelled while running somewhere its schedule does not go (TRUST: OUT OF PLAN).
 */
export type CancelledOffBookedPath = {
	type: "off_booked_path";
	at: Place;
};

/**
 * How the train is cancelled. at is where it was to start, or where it now ends.
 */
export type CancellationKind = CancelledBeforeDeparture | CancelledPartWay | CancelledNotNeeded | CancelledOffBookedPath;

/**
 * A train that won't get to its destination. origin and destination are as booked, and null when we have no name for the place.
 */
export type Cancellation = {
	train: Train;
	service_class: ServiceClass;
	origin: Place | null;
	destination: Place | null;
	cancelled: CancellationKind;
	/** null when nobody says why: a Bay Area trip update never does. */
	reason: CancellationReason | null;
	/** When the railway said so. The newest is first. */
	reported_at: string;
	/**
	 * When it was entered into TRUST: hours before, for a cancellation planned ahead, or after, when Darwin said so first. The same as reported_at if it wasn't.
	 */
	keyed_at: string;
};

export type CancellationsRequest = {
	limit: number;
	passenger_only: boolean;
	/** The railway asked about. */
	network: "gb" | "bay_area";
};

/** A movement TRUST reported at the station. */
export type Movement = {
	train: TrainRef;
	location: Place;
	event: "arrival" | "departure";
	time: MovementTime;
	platform: Platform;
	/** Reported somewhere its schedule does not go. */
	off_route: boolean;
};

/**
 * When a movement was timetabled and when it happened. scheduled and delay_minutes are null for a train off its route, which the timetable does not have here.
 */
export type MovementTime = {
	/** The timetabled time. */
	scheduled: string | null;
	estimate: EstimateActual;
	/** Minutes after scheduled. Negative is early. */
	delay_minutes: number | null;
};

export type ActivityRequest = {
	station: StationArgument;
	limit: number;
	/** The railway asked about. */
	network: "gb" | "bay_area";
};

export type StationMatchStation = {
	type: "station";
	crs: string;
	name: string;
	tiploc: string;
	stanox: string | null;
	calls_today: number;
};

/** Somewhere that is not a public station. */
export type StationMatchLocation = {
	type: "location";
	kind: "depot" | "infrastructure" | "other";
	name: string;
	/** Some depots and sidings carry an operational code. */
	crs: string | null;
	tiploc: string;
	stanox: string | null;
	calls_today: number;
};

export type StationMatch = StationMatchStation | StationMatchLocation;

/**
 * resolves_to is the group, alias or landmark the query itself names, or null.
 */
export type StationSearch = {
	resolves_to: Resolution | null;
	matches: StationMatch[];
	/** true when nothing matched as written and these are the closest names. */
	near_misses: boolean;
};

export type StationsRequest = {
	/** The query as searched. */
	q: string;
	/** The railway asked about. */
	network: "gb" | "bay_area";
};

export type Summary = {
	service_date: string;
	/**
	 * Runs in today's timetable. One that only the timetable has cancelled isn't counted, here or in cancelled.
	 */
	scheduled: number;
	/** Of those, activated so far. */
	started: number;
	/**
	 * Trains reported in the last window_minutes, at a call or passing somewhere, that haven't got to their last call.
	 */
	running_now: {
		count: number;
		window_minutes: number;
	};
	cancelled: {
		/** Trains that make none of their calls. */
		total: number;
		/** Of those, the ones that the timetable has cancelled too. */
		planned: number;
	};
	punctuality: {
		on_time_percent: number;
		definition: string;
		average_lateness_minutes: number;
	};
	movement_reports_today: number;
};

export type EmptyRequest = Record<string, never>;

export type FreshnessFresh = {
	type: "fresh";
	last_stored_seconds_ago: number;
};

export type FreshnessStale = {
	type: "stale";
	last_stored_seconds_ago: number;
};

/** Nothing stored in the window looked at. */
export type FreshnessSilent = {
	type: "silent";
};

/** The database could not be asked. */
export type FreshnessUnknown = {
	type: "unknown";
};

export type Freshness = FreshnessFresh | FreshnessStale | FreshnessSilent | FreshnessUnknown;

export type Feed = {
	stale_after_seconds: number;
	/**
	 * Whether it can be relied on now: arriving, or quiet because no trains are due; behind when what arrives was sent a while ago; recovering when it has only just come back; stopped; or unknown when nobody can tell.
	 */
	condition: "arriving" | "quiet" | "behind" | "recovering" | "stopped" | "unknown";
	freshness: Freshness;
};

export type TrainsRunningCounted = {
	type: "counted";
	count: number;
};

/** The live map did not answer. */
export type TrainsRunningUnknown = {
	type: "unknown";
};

export type TrainsRunning = TrainsRunningCounted | TrainsRunningUnknown;

export type Status = {
	/**
	 * ok only when every feed is arriving, or quiet because no trains are due.
	 */
	health: "ok" | "degraded";
	feeds: {
		trust: Feed;
		td: Feed;
		darwin: Feed;
		vstp: Feed;
	};
	trains_running: TrainsRunning;
	/** ISO 8601 with the railway's offset, e.g. 2026-10-05T14:26:00+01:00. */
	measured_at: string;
};

export type IndexEndpoint = {
	path: string;
	query: string[];
	description: string;
};

export type Index = {
	name: string;
	description: string;
	openapi: string;
	docs: string;
	mcp: string;
	/**
	 * Who may use the API: personal, non-commercial projects only, and a link to the full terms.
	 */
	terms: string;
	endpoints: IndexEndpoint[];
};

/** HTTP 404. */
export type ErrorStationNotFound = {
	type: "station_not_found";
	/** station, from, to, via or calling_at. */
	parameter: string;
	query: string;
	/** Near misses, never acted on for you. Empty when nothing came close. */
	did_you_mean: Station[];
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

/** HTTP 400. */
export type ErrorStationAmbiguous = {
	type: "station_ambiguous";
	parameter: string;
	query: string;
	candidates: Station[];
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

/** HTTP 400. */
export type ErrorSameStation = {
	type: "same_station";
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

/** HTTP 400. */
export type ErrorParameterOutOfRange = {
	type: "parameter_out_of_range";
	parameter: string;
	value: number;
	min: number;
	max: number;
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

/** HTTP 400. */
export type ErrorInvalidParameter = {
	type: "invalid_parameter";
	parameter: string;
	value: string;
	expected: "integer" | "boolean" | "time" | "date" | "headcode" | "network";
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

/** HTTP 400. */
export type ErrorMissingParameter = {
	type: "missing_parameter";
	/** Give at least one of these. */
	parameters: string[];
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

/** HTTP 404. */
export type ErrorTrainNotFound = {
	type: "train_not_found";
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

/** HTTP 404: no such endpoint. */
export type ErrorNotFound = {
	type: "not_found";
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

/** HTTP 405. */
export type ErrorMethodNotAllowed = {
	type: "method_not_allowed";
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

/** HTTP 429. */
export type ErrorRateLimited = {
	type: "rate_limited";
	retry_after_seconds: number;
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

/** HTTP 503. */
export type ErrorDatabaseBusy = {
	type: "database_busy";
	retry_after_seconds: number;
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

/** HTTP 503. */
export type ErrorDatabaseUnavailable = {
	type: "database_unavailable";
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

/** HTTP 503. */
export type ErrorQueryFailed = {
	type: "query_failed";
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

/** HTTP 503. */
export type ErrorStatusUnavailable = {
	type: "status_unavailable";
	retry_after_seconds: number;
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

/** HTTP 500. */
export type ErrorInternal = {
	type: "internal_error";
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

export type ApiError = ErrorStationNotFound | ErrorStationAmbiguous | ErrorSameStation | ErrorParameterOutOfRange | ErrorInvalidParameter | ErrorMissingParameter | ErrorTrainNotFound | ErrorNotFound | ErrorMethodNotAllowed | ErrorRateLimited | ErrorDatabaseBusy | ErrorDatabaseUnavailable | ErrorQueryFailed | ErrorNetworkUnavailable | ErrorStatusUnavailable | ErrorInternal;

export type ErrorResponse = {
	type: "error";
	error: ApiError;
};

export type DeparturesResponse = {
	type: "ok";
	request: DeparturesRequest;
	data: Departure[];
	/** When the database answered. */
	generated_at: string;
	live_data: LiveData;
};

export type JourneyResponse = {
	type: "ok";
	request: JourneyRequest;
	data: Journey[];
	/** When the database answered. */
	generated_at: string;
	live_data: LiveData;
};

export type TrainResponse = {
	type: "ok";
	request: TrainRequest;
	data: TrainRun[];
	/** When the database answered. */
	generated_at: string;
	live_data: LiveData;
};

export type DelaysResponse = {
	type: "ok";
	request: DelaysRequest;
	data: DelayedTrain[];
	/** When the database answered. */
	generated_at: string;
	live_data: LiveData;
};

export type CancellationsResponse = {
	type: "ok";
	request: CancellationsRequest;
	data: Cancellation[];
	/** When the database answered. */
	generated_at: string;
	live_data: LiveData;
};

export type SummaryResponse = {
	type: "ok";
	request: SummaryRequest;
	data: Summary;
	/** When the database answered. */
	generated_at: string;
	live_data: LiveData;
};

export type StationsResponse = {
	type: "ok";
	request: StationsRequest;
	data: StationSearch;
	/** When the database answered. */
	generated_at: string;
	live_data: LiveData;
};

export type ActivityResponse = {
	type: "ok";
	request: ActivityRequest;
	data: Movement[];
	/** When the database answered. */
	generated_at: string;
	live_data: LiveData;
};

export type StatusResponse = {
	type: "ok";
	request: EmptyRequest;
	data: Status;
	/** When the database answered. */
	generated_at: string;
	live_data: LiveData;
};

export type IndexResponse = {
	type: "ok";
	request: EmptyRequest;
	data: Index;
	/** When the database answered. */
	generated_at: string;
	live_data: LiveData;
};

export type SummaryRequest = {
	/** The railway asked about. */
	network: "gb" | "bay_area";
};

/** HTTP 503. The railway asked about isn't being fetched right now. */
export type ErrorNetworkUnavailable = {
	type: "network_unavailable";
	network: string;
	/** For a person reading a log. Branch on type, never on this. */
	message: string;
};

export type LiveDataArriving = {
	type: "arriving";
};

export type LiveDataFeed = {
	/** e.g. darwin, trust, td, vstp, 511:CT. */
	id: string;
	name: string;
	/**
	 * frozen: the railway keeps sending the same old body. unmatched: what it sends is of trains we don't know.
	 */
	condition: "stopped" | "frozen" | "unmatched" | "behind" | "recovering" | "unknown";
	/** UTC. null when nobody knows. */
	last_heard: string | null;
	/** What it costs an answer, as a sentence. */
	affects: string;
};

/** Some of the live feeds behind the answer can't be relied on. */
export type LiveDataImpaired = {
	type: "impaired";
	feeds: LiveDataFeed[];
};

/** Nobody could check the feeds. */
export type LiveDataUnknown = {
	type: "unknown";
};

export type LiveData = LiveDataArriving | LiveDataImpaired | LiveDataUnknown;

/** What a 200 from each path carries. Every other status is an `ErrorResponse`. */
export type Responses = {
	/** What is here. */
	"/v1": IndexResponse;
	/** Live departure board. */
	"/v1/departures/{station}": DeparturesResponse;
	/** Next trains from one station to another. */
	"/v1/journey/{from}/{to}": JourneyResponse;
	/** Where a train is. */
	"/v1/train": TrainResponse;
	/** The worst-delayed trains running now. */
	"/v1/delays": DelaysResponse;
	/** Today's cancellations, most recent first. */
	"/v1/cancellations": CancellationsResponse;
	/** Today's headline numbers. */
	"/v1/summary": SummaryResponse;
	/** Find stations and other locations. */
	"/v1/stations": StationsResponse;
	/** Movements at a station in the last 3 hours. */
	"/v1/stations/{station}/activity": ActivityResponse;
	/** Feed freshness and trains running. */
	"/v1/status": StatusResponse;
};

/** Anything a path can answer. Switch on `type`. */
export type Answer<P extends keyof Responses> = Responses[P] | ErrorResponse;
