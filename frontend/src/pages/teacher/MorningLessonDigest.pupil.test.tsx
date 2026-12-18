import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MorningDifficulties } from './MorningLessonDigest';

const raw = JSON.stringify({kind:'homework_errors_v1',issues:[
  {student:'Семён',difficulty:'Сложение',task:'126 · 17',studentAnswer:'2192',correctAnswer:'2142',source:'a.pdf',page:'1'},
  {student:'Мелисса',difficulty:'Знаменатели',task:'4/6 · 3/8',studentAnswer:'12/72',correctAnswer:'1/4',source:'b.pdf',page:'2'},
]});
afterEach(cleanup);
describe('mistakes of the chosen pupil',()=>{
  it('shows only the chosen pupil, matching е and ё',()=>{
    render(<MorningDifficulties raw={raw} de={false} compact pupil="Семен" />);
    expect(screen.getByText('Семён')).toBeInTheDocument();
    expect(screen.queryByText('Мелисса')).not.toBeInTheDocument();
  });
  it('says so when the chosen pupil has no mistakes',()=>{
    render(<MorningDifficulties raw={raw} de={false} compact pupil="София" />);
    expect(screen.getByText('У ученика София ошибок для разбора пока нет.')).toBeInTheDocument();
  });
});
