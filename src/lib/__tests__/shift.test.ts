import { SHIFT_RELIEF, shiftTime } from "@/lib/shift";

describe("the shift face", () => {
  it("opens at 18:00", () => {
    expect(shiftTime(0, 0)).toBe("18:00");
  });

  it("steps one minute per hour of the day", () => {
    expect(shiftTime(0, 1)).toBe("18:01");
    expect(shiftTime(0, 12)).toBe("18:12");
    expect(shiftTime(0, 23)).toBe("18:23");
  });

  it("steps one hour per day", () => {
    expect(shiftTime(1, 0)).toBe("19:00");
    expect(shiftTime(6, 0)).toBe("00:00");
  });

  it("never runs backwards inside a day", () => {
    const minutes = (face: string): number => {
      const [hours, rest] = face.split(":").map(Number);
      return hours * 60 + rest;
    };
    for (let hour = 1; hour < 24; hour += 1) {
      const previous = (18 * 60 + hour - 1) % (24 * 60);
      const current = (18 * 60 + hour) % (24 * 60);
      expect(minutes(shiftTime(0, hour))).toBe(current);
      expect(minutes(shiftTime(0, hour - 1))).toBe(previous);
    }
  });

  it("clamps the day to the horizon and the hour to the day", () => {
    expect(shiftTime(-4, -1)).toBe(shiftTime(0, 0));
    expect(shiftTime(0, 99)).toBe(shiftTime(0, 23));
  });

  it("names relief", () => {
    expect(SHIFT_RELIEF).toBe("06:00");
  });
});
