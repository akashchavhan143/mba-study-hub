import React, { useContext } from 'react';
import StudyMaterialsLibrary from '../components/StudyMaterialsLibrary';
import { SemesterContext } from '../context/SemesterContext';

export default function StudyMaterials() {
  const { selectedSemesterId } = useContext(SemesterContext);
  return <StudyMaterialsLibrary selectedSemesterId={selectedSemesterId} />;
}
