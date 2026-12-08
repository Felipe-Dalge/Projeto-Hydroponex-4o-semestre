<?php
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
define('HYDROPONEX_LINUX_LIBRARY', true);
require __DIR__.'/../scripts/linux/runtime.php';
$temporary=sys_get_temp_dir().'/hx-media-publish-'.bin2hex(random_bytes(8));
mkdir($temporary,0700);
$public=dirname(__DIR__).'/public';$count=0;
try {
    // Executa o publicador real sobre os assets reais, sem dados/configuração da instalação.
    linux_tree($public.'/assets',$temporary.'/assets',null,true,'assets');
    foreach(new RecursiveIteratorIterator(new RecursiveDirectoryIterator($public.'/assets',FilesystemIterator::SKIP_DOTS)) as $file) {
        if(!$file->isFile())continue;
        $relative=substr($file->getPathname(),strlen($public.'/assets')+1);
        $target=$temporary.'/assets/'.$relative;
        if(!is_file($target)||hash_file('sha256',$target)!==hash_file('sha256',$file->getPathname()))throw new RuntimeException('Asset não publicado integralmente: '.$relative);
        $count++;
    }
    echo "$count assets reais publicados pelo componente Linux e verificados por SHA-256. Não representa instalação Linux completa.\n";
} finally {
    $root=realpath($temporary);
    if($root && str_starts_with(basename($root),'hx-media-publish-')) {
        $items=new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root,FilesystemIterator::SKIP_DOTS),RecursiveIteratorIterator::CHILD_FIRST);
        foreach($items as $file){if($file->isDir())rmdir($file->getPathname());else{chmod($file->getPathname(),0600);unlink($file->getPathname());}}
        rmdir($root);
    }
}
