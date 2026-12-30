import test from "node:test";
import assert from "node:assert/strict";
import { analyse, jobId, mergeJobs, parseDate, studentFacets } from "../scripts/lib/jobs.ts";

const run = (title: string, body: string, d = {}) => analyse({ title }, { title, jobDescription: body, ...d }, "JR1", "2026-03-10", "https://x.test/j");
const job = (r: ReturnType<typeof run>) => { assert.ok("job" in r, JSON.stringify(r)); return r.job; };
const out = (r: ReturnType<typeof run>) => { assert.ok("excluded" in r, JSON.stringify(r)); return r.excluded; };

test("JR numarası ve facet", () => {
  assert.equal(jobId({ bulletFields: ["JR0000012345"] }), "JR0000012345");
  assert.equal(jobId({ externalPath: "/job/X/Y_JR0000077-1" }), "JR0000077");
  assert.deepEqual(studentFacets([{ facetParameter: "jobFamilyGroup", descriptor: "Job Category", values: [{ descriptor: "Student Jobs", id: "a" }, { descriptor: "Staff", id: "b" }] }, { facetParameter: "locations", values: [{ descriptor: "Student Centre", id: "c" }] }]), { jobFamilyGroup: ["a"] });
});
test("tarih biçimleri", () => {
  for (const s of ["2026-04-05", "April 5, 2026", "5 avril 2026", "Apr 5 2026"]) assert.equal(parseDate(s), "2026-04-05");
  assert.equal(parseDate("2026-02-31"), undefined); assert.equal(parseDate("Room 12, 2026"), undefined);
});
test("elemeler", () => {
  assert.equal(out(run("Teaching Assistant - ECON 208", "Undergraduate students")), "TA");
  assert.equal(out(run("Course Lecturer", "")), "course lecturer");
  assert.equal(out(run("Office Clerk", "Students must be approved for Work Study.")), "Work Study şartı");
  assert.equal(out(run("Research Assistant", "Must be enrolled in a PhD program.")), "yüksek lisans/doktora şartı");
  assert.equal(out(run("Student Clerk", "Student job. Deadline to apply: 2026-03-01")), "tarihi geçmiş");
});
test("emin olunamayan silinmez", () => {
  assert.ok(job(run("Research Assistant", "Must be an undergraduate or graduate student.")).needsCheck.length);
  assert.ok(job(run("Clerk", "Student. Work Study students welcome.")).needsCheck.includes("Work Study geçiyor"));
  assert.ok(job(run("Finance Officer", "")).needsCheck.length);
});
test("alanlar, dil ve öncelik", () => {
  const j = job(run("Research Assistant - Desautels", "<p>Undergraduate student.</p><p>Hours per week: 10</p><p>Hourly rate $22.50 per hour</p><p>Fluent French and English required</p><p>Deadline to apply: March 15, 2026</p>"));
  assert.equal(j.priority, "Yüksek"); assert.equal(j.hoursPerWeek, "10"); assert.equal(j.pay, "$22.50 per hour");
  assert.equal(j.deadline, "2026-03-15"); assert.ok(j.frenchRequired);
  const k = job(run("Library Clerk", "Student job. French is an asset."));
  assert.equal(k.priority, "Orta"); assert.ok(!k.frenchRequired); assert.equal(k.pay, "belirtilmemiş");
  assert.equal(job(run("Research Assistant - Cell Biology Lab", "Undergraduate student")).priority, "Düşük");
});
test("yarım taramada eski ilanlar korunur, tamda kalkanlar silinir", () => {
  const a = job(run("Library Clerk", "Student job"));
  assert.equal(mergeJobs([a], [], null, "2026-03-11").length, 1);
  assert.equal(mergeJobs([a], [], new Set(), "2026-03-11").length, 0);
  assert.equal(mergeJobs([{ ...a, deadline: "2026-03-10" }], [], null, "2026-03-11").length, 0);
});
