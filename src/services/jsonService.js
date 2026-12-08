import semesters from '../data/fallback/semesters.json';
import subjects from '../data/fallback/subjects.json';
import units from '../data/fallback/units.json';
import resources from '../data/fallback/resources.json';
import questions from '../data/fallback/questions.json';

export const jsonService = {
  async getSemesters() { return semesters; },
  async getSubjectsBySemester(semesterId) { return subjects.filter(x => x.semester_id === semesterId); },
  async getUnitsBySubject(subjectId) { return units.filter(x => x.subject_id === subjectId); },
  async getAllSubjects() { return subjects; },
  async getUnitById(unitId) { return units.find(x => x.id === unitId) || null; },
  async getResourcesByUnit(unitId) { return resources.filter(x => x.unit_id === unitId); },
  async getQuestionsByUnit(unitId) {
    return questions.filter(question => question.unit_id === unitId);
  },
  async getAllResources() { return resources; },
  async getAllQuestions() { return questions; },
  async getShortNoteByUnit() { return null; },
  async getAllShortNotes() { return []; },
  async getMySubmissions() { return []; },
  async getAllUnits() { return units; },
};
