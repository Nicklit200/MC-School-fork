import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, cleanup , waitFor} from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { I18nProvider } from '../../i18n/I18nContext';
import { LessonWorkspacePage } from './LessonWorkspacePage';
import { api, request } from '../../api/client';
import { completedLessonApi, lessonPreparationApi } from '../../api/lessonPreparation';
// The new page is tried out on the owner's account, so the tests sign in as the owner.
vi.mock('../../auth/AuthContext',()=>({useAuth:()=>({user:{id:'14e3c7c1-1fc8-41bd-858a-6c20efdd957a',role:'TEACHER'}}),useOptionalUser:()=>({id:'14e3c7c1-1fc8-41bd-858a-6c20efdd957a'})}));
vi.mock('../../api/client',()=>({api:{substitutionPreparation:{list:vi.fn(async()=>[]),cardQuestions:vi.fn(async()=>[]),assignCards:vi.fn()},lessons:{groupLessons:vi.fn(),participants:vi.fn(),homeworkStats:vi.fn(),savedGroupLessons:vi.fn(async()=>[])},groups:{get:vi.fn()},homeworks:{listForStudent:vi.fn()},cards:{listForHomework:vi.fn()},students:{list:vi.fn(),lessonHistory:vi.fn(async()=>[])}},request:vi.fn()}));
vi.mock('../../api/lessonPreparation',()=>({lessonPreparationApi:{get:vi.fn(),update:vi.fn(),assignHomeworkSeries:vi.fn(),uploadWorkbook:vi.fn(),uploadAnswers:vi.fn()},completedLessonApi:{list:vi.fn()}}));
vi.mock('./PersonalWorkbooksPanel',()=>({PersonalWorkbooksPanel:({lesson,students,fixedRoster}:{lesson:{groupId?:string|null}|null;students:Array<{fullName:string}>;fixedRoster?:Array<{studentName:string}>})=>lesson?<div data-testid="participant-panel" data-group-id={lesson.groupId??''}>{fixedRoster?.map(p=>p.studentName).join(', ') || students.map(student=>student.fullName).join(', ')}</div>:null}));
vi.mock('./GoogleDrivePdfPicker',()=>({GoogleDrivePdfPicker:()=> <button>Google Drive</button>}));
vi.mock('../../components/LessonHomeworkSeriesPanel',()=>({LessonHomeworkSeriesPanel:()=> <div>Настройки срока и файла</div>}));
vi.mock('../../features/online-classes/StartOnlineClassButton',()=>({StartOnlineClassButton:()=> <button>Начать онлайн-урок</button>}));
beforeEach(()=>{
  cleanup();vi.clearAllMocks();localStorage.clear();vi.mocked(request).mockResolvedValue([] as never);
  vi.mocked(api.substitutionPreparation.list).mockResolvedValue([]);
  vi.mocked(api.groups.get).mockResolvedValue({students:[]} as never);
  vi.mocked(api.homeworks.listForStudent).mockResolvedValue([] as never);
  vi.mocked(api.lessons.homeworkStats).mockResolvedValue({from:'2026-10-29',to:'2026-11-05',sincePreviousLesson:true,students:[
    {studentId:'melissa',studentName:'Мелисса',assigned:7,submitted:5,pending:2},
    {studentId:'sofia',studentName:'София',assigned:7,submitted:6,pending:1},
  ]} as never);
  vi.mocked(api.lessons.groupLessons).mockResolvedValue([{eventId:'lesson-1',title:'Дроби',groupName:'Математика',startsAt:'2026-11-05T14:00:00Z',endsAt:'2026-11-05T15:00:00Z'}] as never);
  vi.mocked(api.students.list).mockResolvedValue([{id:'vitalina',fullName:'Виталина',status:'ACTIVE'}] as never);
  vi.mocked(lessonPreparationApi.get).mockResolvedValue({eventId:'lesson-1',homeworkNotes:'Задания 1-3',difficulties:'Знаки',coveredMaterial:'Дроби',lessonPlan:'План',manualTranscriptText:null,transcriptText:'Автоматическая запись'} as never);
  vi.mocked(completedLessonApi.list).mockResolvedValue([]);
  vi.mocked(lessonPreparationApi.update).mockResolvedValue({} as never);
  HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};
  HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};
});
function mount(){render(<I18nProvider><MemoryRouter initialEntries={['/teacher/lessons/lesson-1']}><Routes><Route path="/teacher/lessons/:eventId" element={<LessonWorkspacePage/>}/></Routes></MemoryRouter></I18nProvider>);}
describe('lesson workspace',()=>{
  it('opens the same complete workspace for a replacement with the real roster and replaceable shared material',async()=>{
    vi.mocked(api.substitutionPreparation.list).mockResolvedValue([{id:'sub',sourceTeacherId:'source',eventId:'lesson-1',
      classId:'original-room',classStatus:'LIVE',substituteTeacherId:'teacher',substituteName:'Матвей',
      title:'Группа 5',startsAt:'2099-12-17T17:00:00Z',endsAt:'2099-12-17T18:00:00Z',expiresAt:'2099-12-18T18:00:00Z',
      pupils:[{studentId:'max',name:'Максим'},{studentId:'seb',name:'Себастьян'}]}]);
    vi.mocked(api.lessons.groupLessons).mockResolvedValue([]);
    const prep={eventId:'lesson-1',hasWorkbook:true,workbookFilename:'old.pdf',hasAnswers:true,answersFilename:'old-solutions.pdf'};
    vi.mocked(lessonPreparationApi.get).mockResolvedValue(prep as never);
    vi.mocked(lessonPreparationApi.uploadWorkbook).mockResolvedValue({...prep,workbookFilename:'new.pdf'} as never);
    mount();
    await screen.findByRole('heading',{name:/Группа 5/});
    expect(screen.getByText('Замена')).toBeInTheDocument();
    expect(screen.getByRole('heading',{name:'Общая рабочая тетрадь'})).toBeInTheDocument();
    expect(screen.getByTestId('participant-panel')).toHaveTextContent('Максим, Себастьян');
    expect(screen.getByRole('heading',{name:'История уроков учеников'})).toBeInTheDocument();
    expect(screen.queryByText('Пробный урок')).not.toBeInTheDocument();
    expect(api.students.list).not.toHaveBeenCalled();
    const file=new File(['%PDF-1.7'],'new.pdf',{type:'application/pdf'});
    fireEvent.change(screen.getByLabelText('Загрузить тетрадь'),{target:{files:[file]}});
    await screen.findByText('new.pdf');
    expect(lessonPreparationApi.uploadWorkbook).toHaveBeenCalledWith('lesson-1',file);
  });

  it('still opens a lesson outside the own schedule when the substitution lookup is refused (admin account)',async()=>{
    vi.mocked(api.lessons.groupLessons).mockResolvedValue([]);
    vi.mocked(api.substitutionPreparation.list).mockRejectedValue(Object.assign(new Error('Forbidden'),{status:403}));
    mount();
    await waitFor(()=>expect(lessonPreparationApi.get).toHaveBeenCalledWith('lesson-1'));
    await waitFor(()=>expect(document.querySelector('.workspace-info-grid')).not.toBeNull());
    expect(screen.queryByText(/Что-то пошло не так|Forbidden|Урок недоступен/)).not.toBeInTheDocument();
  });

  it('opens from the saved schedule when the live calendar refresh fails',async()=>{
    vi.mocked(api.lessons.savedGroupLessons).mockResolvedValue([{eventId:'lesson-1',title:'Дроби',groupName:'Математика',startsAt:'2026-11-05T14:00:00Z',endsAt:'2026-11-05T15:00:00Z'}] as never);
    vi.mocked(api.lessons.groupLessons).mockRejectedValue(new Error('Google calendar unavailable'));
    mount();
    await screen.findByRole('heading',{name:'Дроби'});
    expect(api.lessons.groupLessons).not.toHaveBeenCalled();
    expect(screen.queryByText(/Что-то пошло не так/)).not.toBeInTheDocument();
  });

  it('keeps assignment settings in a dialog and removes the retired panels',async()=>{
    mount();await screen.findByRole('heading',{name:'Дроби'});
    expect(screen.queryByText('AI пилот Николая')).not.toBeInTheDocument();
    expect(screen.queryByText('Камера тетради')).not.toBeInTheDocument();
    // Rarely needed actions live in the "more" menu, not in cards of their own.
    expect(screen.queryByRole('heading',{name:'Документ пройденного урока'})).not.toBeInTheDocument();
    expect(screen.queryByRole('heading',{name:'Транскрипция'})).not.toBeInTheDocument();
    expect(screen.queryByRole('heading',{name:'Карточки'})).not.toBeInTheDocument();
    expect(screen.queryByText('Просмотреть текст')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Ещё действия'}));
    for (const item of ['Добавить ученика','Задать карточки','Транскрипция урока','Создать документ пройденного урока','Все документы'])
      expect(screen.getByRole('menuitem',{name:item})).toBeInTheDocument();
    fireEvent.click(screen.getByRole('menuitem',{name:'Все документы'}));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveTextContent('Документ добавится после урока.');
    fireEvent.click(screen.getByRole('button',{name:'Закрыть'}));
    expect(screen.getByText('Настройки срока и файла')).not.toBeVisible();
    fireEvent.click(screen.getByRole('button',{name:'Выдать домашку'}));
    expect(screen.getByText('Настройки срока и файла')).toBeVisible();
    fireEvent.click(screen.getByRole('button',{name:'Закрыть'}));
    expect(screen.getByText('Настройки срока и файла')).not.toBeVisible();
  });
  it('passes the current lesson and only active students to one-off participant management',async()=>{
    vi.mocked(api.lessons.groupLessons).mockResolvedValue([{eventId:'lesson-1',title:'Дроби',groupName:'Математика',groupId:'group-1',studentId:null,studentName:null,participantStudentIds:['semen'],startsAt:'2099-11-05T14:00:00Z',endsAt:'2099-11-05T15:00:00Z'}] as never);
    vi.mocked(api.students.list).mockResolvedValue([
      {id:'vitalina',fullName:'Виталина',status:'ACTIVE'},
      {id:'inactive',fullName:'Неактивный ученик',status:'INACTIVE'},
    ] as never);
    mount();
    await screen.findByRole('heading',{name:'Дроби'});
    const panel=await screen.findByTestId('participant-panel');
    expect(panel).toHaveAttribute('data-group-id','group-1');
    expect(panel).toHaveTextContent('Виталина');
    expect(panel).not.toHaveTextContent('Неактивный ученик');
    expect(api.students.list).toHaveBeenCalledTimes(1);
  });

  it('switches the displayed homework error with previous and next arrows, wrapping at both ends',async()=>{
    vi.mocked(lessonPreparationApi.get).mockResolvedValue({
      eventId:'lesson-1',
      homeworkNotes:'София: задано 2, сдано 2, ещё не сдано 0.',
      difficulties:JSON.stringify({kind:'homework_errors_v1',issues:[
        {student:'Мелисса', difficulty:'Знак', task:'Первое задание', studentAnswer:'-1', correctAnswer:'1', source:'sofia-2026-11-21.pdf', page:'Aufgabe 1'},
        {student:'Мелисса', difficulty:'Раскрытие скобок', task:'Второе задание', studentAnswer:'2', correctAnswer:'3', source:'vitalina-2026-11-21.pdf', page:'Aufgabe 2'},
        {student:'Мелисса', difficulty:'Вычисление', task:'Третье задание', studentAnswer:'4', correctAnswer:'5', source:'melissa-2026-11-21.pdf', page:'Aufgabe 3'},
      ]}),
      coveredMaterial:'Дроби',lessonPlan:'План',manualTranscriptText:null,transcriptText:'Автоматическая запись',
    } as never);
    mount();await screen.findByRole('heading',{name:'Дроби'});
    expect(screen.getByText('Первое задание')).toBeInTheDocument();
    expect(screen.getByText('Ошибка 1 из 3')).toBeInTheDocument();
    expect(screen.queryByText('Второе задание')).not.toBeInTheDocument();
    expect(screen.queryByText('Показать остальные ошибки: 2')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Следующая ошибка'}));
    expect(screen.getByText('Второе задание')).toBeInTheDocument();
    expect(screen.getByText('Ошибка 2 из 3')).toBeInTheDocument();
    expect(screen.queryByText('Первое задание')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Предыдущая ошибка'}));
    expect(screen.getByText('Первое задание')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Предыдущая ошибка'}));
    expect(screen.getByText('Третье задание')).toBeInTheDocument();
    expect(screen.getByText('Ошибка 3 из 3')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'Следующая ошибка'}));
    expect(screen.getByText('Ошибка 1 из 3')).toBeInTheDocument();
  });

  it('typesets fractions and square roots in the exercise and both answers',async()=>{
    vi.mocked(lessonPreparationApi.get).mockResolvedValue({
      eventId:'lesson-1', homeworkNotes:'',
      difficulties:JSON.stringify({kind:'homework_errors_v1',issues:[{
        student:'Мелисса', difficulty:'Дроби', task:'-1/2+3/4-(-1/4), вычислить',
        studentAnswer:'12/8', correctAnswer:'1/2, так как -4/8+6/8+2/8=4/8',
        source:'sofia_2026-11-21.pdf', page:'Aufgabe 1',
      }]}),
      coveredMaterial:'Дроби',lessonPlan:'План',manualTranscriptText:null,transcriptText:'',
    } as never);
    mount();await screen.findByRole('heading',{name:'Дроби'});
    const card = screen.getByRole('article');
    expect(card.querySelectorAll('mfrac')).toHaveLength(9);
    expect(card).toHaveTextContent('вычислить');
    expect(card).toHaveTextContent('так как');
  });
  it('shows only key real homework mistakes and never the manual note fields',async()=>{
    vi.mocked(lessonPreparationApi.get).mockResolvedValue({
      eventId:'lesson-1',
      homeworkNotes:'Мелисса: задано 7, сдано 5, ещё не сдано 2. В анализе 5 работ.\nСофия: задано 7, сдано 6, ещё не сдано 1.',
      difficulties:JSON.stringify({kind:'homework_errors_v1',issues:[
        {student:'София',difficulty:'Знаки перед скобками',task:'Berechne -3 + 8.',
         studentAnswer:'-5',correctAnswer:'5',source:'sofia_2026-11-21.pdf',page:'Aufgabe 2'}
      ]}),
      coveredMaterial:'Дроби',lessonPlan:'План',manualTranscriptText:null,transcriptText:'Автоматическая запись'
    } as never);
    mount(); await screen.findByRole('heading',{name:'Дроби'});
    // One pill per pupil of the lesson switches the statistics and the mistakes shown.
    const melissa = await screen.findByRole('button',{name:'Мелисса'});
    expect(melissa).toHaveAttribute('aria-pressed','true');
    expect(await screen.findByText('У ученика Мелисса ошибок для разбора пока нет.')).toBeInTheDocument();
    expect(screen.queryByText('Ошибка со знаком')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button',{name:'София'}));
    // The pupil's statistics reload, so wait until the card has settled.
    await waitFor(()=>{
      expect(screen.getByText('Ошибка со знаком')).toBeInTheDocument();
      expect(screen.getByRole('article')).toHaveTextContent('Berechne');
    },{timeout:3000});
    expect(screen.getByText('Ученик')).toBeInTheDocument();
    expect(screen.getByText('Правильно')).toBeInTheDocument();
    expect(screen.getByRole('button',{name:'София'})).toHaveAttribute('aria-pressed','true');
    expect(screen.getByRole('button',{name:'Мелисса'})).toHaveAttribute('aria-pressed','false');
    expect(screen.getByText('Главных ошибок для разбора: 1')).toBeInTheDocument();
    expect(screen.getByText('Только основные подтверждённые примеры, не общее число всех ошибок.')).toBeInTheDocument();
    expect(screen.getAllByText('София').length).toBeGreaterThan(0);
    expect(screen.queryByRole('textbox',{name:'Информация о домашке'})).not.toBeInTheDocument();
    expect(screen.queryByRole('button',{name:'Сохранить информацию'})).not.toBeInTheDocument();
    expect(lessonPreparationApi.update).not.toHaveBeenCalled();
  });
});
