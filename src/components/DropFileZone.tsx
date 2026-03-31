import { useDropzone } from 'react-dropzone';

export function DropFileZone(props: {
  onFile: (file: File) => void;
  onError?: (message: string) => void;
}) {
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    multiple: false,
    accept: {
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls'],
    },
    onDropAccepted: (files) => {
      if (!files.length) return;
      props.onFile(files[0]);
    },
    onDropRejected: () => {
      props.onError?.('Desteklenmeyen dosya türü. Lütfen `.xlsx` veya `.xls` yükleyin.');
    },
  });

  return (
    <div
      {...getRootProps()}
      className={[
        'flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center',
        isDragActive
          ? 'border-indigo-500 bg-indigo-50 dark:border-indigo-400 dark:bg-indigo-950/30'
          : 'border-slate-300 bg-white/60 hover:bg-white dark:border-slate-800 dark:bg-slate-950/20 dark:hover:bg-slate-950/40',
      ].join(' ')}
    >
      <input {...getInputProps()} />
      <div className="text-sm font-medium text-slate-800 dark:text-slate-100">
        {isDragActive ? 'Dosyayı bırakın...' : 'Excel dosyanızı buraya sürükleyin veya seçin'}
      </div>
      <div className="mt-2 text-xs text-slate-600 dark:text-slate-300">
        Desteklenen: `.xlsx`, `.xls`
      </div>
    </div>
  );
}

